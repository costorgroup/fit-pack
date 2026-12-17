import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Request } from 'express';
import { announcementEmail } from '@fitpack/emails';
import { type Prisma } from '../../generated/prisma/client.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import type {
  ActiveBannerDto,
  AnnouncementDto,
  SaveAnnouncementDto,
} from './dto/announcement.dto.js';

type TAudience = SaveAnnouncementDto['audience'];
type TKind = SaveAnnouncementDto['kind'];
type TAnnouncement = Prisma.AnnouncementGetPayload<{
  include: { city: true; createdBy: { select: { email: true } } };
}>;

/** Recipients handled per transaction by the delivery job. */
export const ANNOUNCEMENT_BATCH = 500;
/** How far ahead an announcement may be scheduled. */
const MAX_SCHEDULE_DAYS = 90;

const include = { city: true, createdBy: { select: { email: true } } } as const;

const fail = (
  code: 'VALIDATION_FAILED' | 'CONFLICT' | 'NOT_FOUND',
  message: string,
  field?: string,
) =>
  new AppException(
    code,
    code === 'CONFLICT'
      ? HttpStatus.CONFLICT
      : code === 'NOT_FOUND'
        ? HttpStatus.NOT_FOUND
        : HttpStatus.UNPROCESSABLE_ENTITY,
    field ? undefined : message,
    field ? { [field]: [message] } : undefined,
  );

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const toDto = (a: TAnnouncement): AnnouncementDto => ({
  id: a.id,
  kind: a.kind,
  title: a.title,
  body: a.body,
  audience: a.audience,
  cityId: a.cityId,
  cityName: a.city?.name ?? null,
  banner: a.banner,
  bannerFrom: iso(a.bannerFrom),
  bannerUntil: iso(a.bannerUntil),
  email: a.email,
  push: a.push,
  status: a.status,
  sendAt: iso(a.sendAt),
  sentAt: iso(a.sentAt),
  recipientCount: a.recipientCount,
  createdBy: a.createdBy.email,
  createdAt: a.createdAt.toISOString(),
});

/**
 * Who an announcement reaches. Customers are counted once per account: a household member's
 * notices go to the owner (ADR 019), so a household is in a city or has an active plan when
 * the owner or any of its members does.
 */
export const audienceWhere = (
  audience: TAudience,
  cityId: string | null,
): Prisma.UserWhereInput => {
  if (audience === 'STAFF') {
    return { status: 'ACTIVE', roles: { some: { role: { isStaff: true } } } };
  }
  const customers: Prisma.UserWhereInput = {
    status: 'ACTIVE',
    managedById: null,
    roles: { some: { role: { code: 'CUSTOMER' } } },
  };
  if (audience === 'CITY_CUSTOMERS') {
    const inCity = {
      customerProfile: { cityId: cityId ?? '00000000-0000-0000-0000-000000000000' },
    };
    return { ...customers, OR: [inCity, { householdMembers: { some: inCity } }] };
  }
  if (audience === 'ACTIVE_PLAN_CUSTOMERS') {
    const active = { subscriptions: { some: { status: 'ACTIVE' as const } } };
    return { ...customers, OR: [active, { householdMembers: { some: active } }] };
  }
  return customers;
};

/**
 * Announcements for everyone (ADR 035): maintenance, price changes and news. Staff write a
 * draft, see how many people it reaches, and publish it now or for later. A job delivers it in
 * batches: always to the notification center, and by e-mail and push when chosen. Each person
 * gets it once (`Notification.announcementId + userId` is unique). The banner is shown live to
 * whoever matches the audience while its period lasts, so people who join later see it too.
 */
@Injectable()
export class AnnouncementsService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger('Announcements');

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: EmailOutboxService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(
      () =>
        void this.deliverDue().catch((e: unknown) =>
          this.logger.error('Announcement delivery failed', e instanceof Error ? e.stack : e),
        ),
      60_000,
    );
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ── Staff ────────────────────────────────────────────────────────────────────

  async list(): Promise<AnnouncementDto[]> {
    const rows = await this.prisma.announcement.findMany({
      include,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map(toDto);
  }

  async count(audience: TAudience, cityId: string | null): Promise<number> {
    return this.prisma.user.count({ where: audienceWhere(audience, cityId) });
  }

  async create(staffId: string, dto: SaveAnnouncementDto, req: Request) {
    const data = await this.validate(dto);
    const a = await this.prisma.$transaction(async (tx) => {
      const row = await tx.announcement.create({
        data: { ...data, createdById: staffId },
        include,
      });
      await this.audit.record(
        {
          action: 'announcement.create',
          entityType: 'Announcement',
          entityId: row.id,
          actorUserId: staffId,
          after: { kind: row.kind, title: row.title, audience: row.audience },
          request: req,
        },
        tx,
      );
      return row;
    });
    return toDto(a);
  }

  /** A draft or a scheduled announcement can still be edited; a scheduled one stays scheduled. */
  async update(staffId: string, id: string, dto: SaveAnnouncementDto, req: Request) {
    const current = await this.find(id);
    if (current.status !== 'DRAFT' && current.status !== 'SCHEDULED') {
      throw fail('CONFLICT', 'Poslato ili otkazano obaveštenje se ne može menjati.');
    }
    const data = await this.validate(dto);
    const a = await this.prisma.$transaction(async (tx) => {
      const row = await tx.announcement.update({ where: { id }, data, include });
      await this.audit.record(
        {
          action: 'announcement.update',
          entityType: 'Announcement',
          entityId: id,
          actorUserId: staffId,
          before: { title: current.title, audience: current.audience },
          after: { title: row.title, audience: row.audience },
          request: req,
        },
        tx,
      );
      return row;
    });
    return toDto(a);
  }

  async remove(staffId: string, id: string, req: Request) {
    const current = await this.find(id);
    if (current.status !== 'DRAFT') {
      throw fail('CONFLICT', 'Brišu se samo nacrti; zakazano obaveštenje otkažite.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.announcement.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'announcement.delete',
          entityType: 'Announcement',
          entityId: id,
          actorUserId: staffId,
          before: { title: current.title },
          request: req,
        },
        tx,
      );
    });
  }

  /** Now (the job picks it up within a minute) or at `sendAt`. */
  async publish(staffId: string, id: string, sendAt: string | null | undefined, req: Request) {
    const current = await this.find(id);
    if (current.status !== 'DRAFT' && current.status !== 'SCHEDULED') {
      throw fail('CONFLICT', 'Obaveštenje je već poslato ili otkazano.');
    }
    const now = this.clock.now();
    const at = sendAt ? new Date(sendAt) : now;
    if (sendAt && at.getTime() < now.getTime() - 60_000) {
      throw fail('VALIDATION_FAILED', 'Vreme slanja je prošlo.', 'sendAt');
    }
    if (at.getTime() > now.getTime() + MAX_SCHEDULE_DAYS * 86_400_000) {
      throw fail(
        'VALIDATION_FAILED',
        `Zakazati se može najviše ${MAX_SCHEDULE_DAYS} dana unapred.`,
        'sendAt',
      );
    }
    if (current.banner && current.bannerUntil && current.bannerUntil <= at) {
      throw fail('VALIDATION_FAILED', 'Traka bi istekla pre slanja.', 'bannerUntil');
    }
    const a = await this.prisma.$transaction(async (tx) => {
      const row = await tx.announcement.update({
        where: { id },
        data: { status: 'SCHEDULED', sendAt: at },
        include,
      });
      await this.audit.record(
        {
          action: 'announcement.publish',
          entityType: 'Announcement',
          entityId: id,
          actorUserId: staffId,
          after: {
            sendAt: at.toISOString(),
            audience: row.audience,
            email: row.email,
            push: row.push,
          },
          request: req,
        },
        tx,
      );
      return row;
    });
    if (!sendAt && this.config.jobsEnabled) {
      void this.deliverDue().catch((e: unknown) =>
        this.logger.error('Announcement delivery failed', e instanceof Error ? e.stack : e),
      );
    }
    return toDto(a);
  }

  /** Stops a scheduled one, or takes a sent one's banner down early. */
  async cancel(staffId: string, id: string, req: Request) {
    const current = await this.find(id);
    let data: Prisma.AnnouncementUpdateInput;
    if (current.status === 'SCHEDULED') data = { status: 'CANCELLED' };
    else if (current.status === 'SENT' && current.banner) data = { bannerUntil: this.clock.now() };
    else throw fail('CONFLICT', 'Ovo obaveštenje se ne može otkazati.');
    const a = await this.prisma.$transaction(async (tx) => {
      const row = await tx.announcement.update({ where: { id }, data, include });
      await this.audit.record(
        {
          action:
            current.status === 'SCHEDULED' ? 'announcement.cancel' : 'announcement.end_banner',
          entityType: 'Announcement',
          entityId: id,
          actorUserId: staffId,
          request: req,
        },
        tx,
      );
      return row;
    });
    return toDto(a);
  }

  // ── Readers ──────────────────────────────────────────────────────────────────

  /** Banners the caller should see now: staff banners in the console, customer ones in the app. */
  async activeBanners(p: TAuthPrincipal): Promise<ActiveBannerDto[]> {
    const now = this.clock.now();
    const rows = await this.prisma.announcement.findMany({
      where: {
        status: 'SENT',
        banner: true,
        audience: p.audience === 'STAFF' ? 'STAFF' : { not: 'STAFF' },
        AND: [
          { OR: [{ bannerFrom: null }, { bannerFrom: { lte: now } }] },
          { OR: [{ bannerUntil: null }, { bannerUntil: { gt: now } }] },
        ],
      },
      orderBy: { sentAt: 'desc' },
      take: 5,
    });
    // The account the announcement is addressed to: a household member's owner.
    const owner = p.actingUserId ?? p.userId;
    const visible: ActiveBannerDto[] = [];
    for (const a of rows) {
      const match = await this.prisma.user.count({
        where: { AND: [{ id: owner }, audienceWhere(a.audience, a.cityId)] },
      });
      if (match === 0) continue;
      visible.push({
        id: a.id,
        kind: a.kind,
        title: a.title,
        body: a.body,
        until: iso(a.bannerUntil),
      });
    }
    return visible;
  }

  // ── Delivery job ─────────────────────────────────────────────────────────────

  /** Delivers announcements whose time has come. Returns how many notices were created. */
  async deliverDue(now = this.clock.now()): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      const due = await this.prisma.announcement.findMany({
        where: { status: 'SCHEDULED', sendAt: { lte: now } },
        orderBy: { sendAt: 'asc' },
        take: 10,
      });
      let total = 0;
      for (const a of due) total += await this.deliver(a.id);
      return total;
    } finally {
      this.running = false;
    }
  }

  private async deliver(id: string): Promise<number> {
    const a = await this.prisma.announcement.findUniqueOrThrow({ where: { id } });
    const brand = await this.outbox.brand();
    const href = '/notifications';
    const link = `${a.audience === 'STAFF' ? this.config.adminAppUrl : this.config.webAppUrl}${href}`;
    const rendered = a.email
      ? announcementEmail(brand, { title: a.title, body: a.body, link })
      : null;
    const template = `announcement_${a.kind.toLowerCase()}`;
    let created = 0;
    for (;;) {
      const batch = await this.prisma.$transaction(async (tx) => {
        // Someone may have cancelled it meanwhile.
        const still = await tx.announcement.findUnique({ where: { id }, select: { status: true } });
        if (still?.status !== 'SCHEDULED') return -1;
        const people = await tx.user.findMany({
          where: {
            AND: [
              audienceWhere(a.audience, a.cityId),
              { notifications: { none: { announcementId: id } } },
            ],
          },
          select: {
            id: true,
            email: true,
            notificationPrefs: { select: { marketing: true } },
          },
          orderBy: { id: 'asc' },
          take: ANNOUNCEMENT_BATCH,
        });
        if (people.length === 0) return 0;
        const ids = people.map((u) => u.id);
        await tx.notification.createMany({
          data: ids.map((userId) => ({
            userId,
            announcementId: id,
            category: 'ANNOUNCEMENT' as const,
            template,
            title: a.title.slice(0, 160),
            body: a.body,
            href,
          })),
          skipDuplicates: true,
        });
        if (rendered) {
          // Maintenance and price changes are service notices for everyone; news goes only
          // to customers who agreed to receive news by e-mail.
          const mailTo = people.filter(
            (u) => a.audience === 'STAFF' || !isNews(a.kind) || u.notificationPrefs?.marketing,
          );
          if (mailTo.length > 0) {
            await tx.emailOutbox.createMany({
              data: mailTo.map((u) => ({
                userId: u.id,
                template,
                toEmail: u.email,
                subject: rendered.subject,
                html: rendered.html,
                text: rendered.text,
              })),
            });
          }
        }
        if (a.push) {
          const devices = await tx.pushDevice.findMany({
            where: { userId: { in: ids }, disabledAt: null },
            select: { id: true, userId: true },
          });
          if (devices.length > 0) {
            await tx.pushOutbox.createMany({
              data: devices.map((d) => ({
                userId: d.userId,
                deviceId: d.id,
                template,
                title: a.title.slice(0, 120),
                body: a.body.slice(0, 500),
                data: { href, personId: null },
              })),
            });
          }
        }
        await tx.announcement.update({
          where: { id },
          data: { recipientCount: { increment: people.length } },
        });
        return people.length;
      });
      if (batch <= 0) {
        if (batch === 0) {
          await this.prisma.announcement.updateMany({
            where: { id, status: 'SCHEDULED' },
            data: { status: 'SENT', sentAt: this.clock.now() },
          });
        }
        return created;
      }
      created += batch;
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private async find(id: string) {
    const a = await this.prisma.announcement.findUnique({ where: { id } });
    if (!a) throw fail('NOT_FOUND', 'Obaveštenje nije pronađeno.');
    return a;
  }

  private async validate(dto: SaveAnnouncementDto) {
    const cityId = dto.audience === 'CITY_CUSTOMERS' ? (dto.cityId ?? null) : null;
    if (dto.audience === 'CITY_CUSTOMERS') {
      if (!cityId) throw fail('VALIDATION_FAILED', 'Izaberite grad.', 'cityId');
      const city = await this.prisma.city.findUnique({ where: { id: cityId } });
      if (!city) throw fail('VALIDATION_FAILED', 'Grad ne postoji.', 'cityId');
    }
    const bannerFrom = dto.banner && dto.bannerFrom ? new Date(dto.bannerFrom) : null;
    const bannerUntil = dto.banner && dto.bannerUntil ? new Date(dto.bannerUntil) : null;
    if (dto.banner && !bannerUntil) {
      throw fail('VALIDATION_FAILED', 'Navedite do kada se traka prikazuje.', 'bannerUntil');
    }
    if (bannerFrom && bannerUntil && bannerUntil <= bannerFrom) {
      throw fail('VALIDATION_FAILED', 'Kraj mora biti posle početka.', 'bannerUntil');
    }
    if (bannerUntil && bannerUntil <= this.clock.now()) {
      throw fail('VALIDATION_FAILED', 'Kraj prikaza je već prošao.', 'bannerUntil');
    }
    return {
      kind: dto.kind as TKind,
      title: dto.title.trim(),
      body: dto.body.trim(),
      audience: dto.audience,
      cityId,
      banner: dto.banner,
      bannerFrom,
      bannerUntil,
      email: dto.email,
      push: dto.push,
    };
  }
}

const isNews = (kind: string) => kind === 'INFO';
