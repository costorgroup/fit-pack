import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { supportReplyEmail } from '@fitpack/emails';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { NotificationCenterService } from '../push/notification-center.service.js';
import { cleanSubject, replySubject, stripQuoted, threadNumberFrom } from './calc/email-text.js';
import type {
  ContactFormDto,
  InboundEmailDto,
  InboundResultDto,
  MySupportThreadDto,
  SupportListQueryDto,
  SupportSummaryDto,
  SupportThreadDto,
  SupportThreadSummaryDto,
  UpdateSupportThreadDto,
} from './dto/support.dto.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

type TPerson = {
  id: string;
  email: string;
  customerProfile: { displayName: string | null } | null;
} | null;
const personName = (u: NonNullable<TPerson>) => u.customerProfile?.displayName || u.email;
const person = (u: TPerson) => (u ? { id: u.id, name: personName(u) } : null);
const personInclude = { select: { id: true, email: true, customerProfile: true } } as const;

const threadInclude = {
  customer: personInclude,
  assignedTo: personInclude,
  messages: { orderBy: { createdAt: 'desc' as const }, take: 1 },
} satisfies Prisma.SupportThreadInclude;

/** Address inside "Name <a@b>" (or the address itself). */
const addressOf = (from: string) => /<([^>]+)>/.exec(from)?.[1] ?? from.trim();

/**
 * Support inbox (ADR 032): e-mails to podrska@ (via the Cloudflare Email Worker) and messages
 * written in the customer app land in one inbox, linked to the customer by e-mail. Staff answer
 * from the admin; answers go out by e-mail from the support address as replies in the same
 * conversation (Message-ID / In-Reply-To / References and "[#S-1042]" in the subject), and
 * show in the customer's app. Internal notes never leave the admin.
 */
@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: EmailOutboxService,
    private readonly center: NotificationCenterService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  private get supportAddress() {
    return addressOf(this.config.email.supportFrom).toLowerCase();
  }

  private get messageDomain() {
    return this.supportAddress.split('@')[1] ?? 'fitpack.rs';
  }

  // ── Incoming e-mail ──────────────────────────────────────────────────────────

  async ingestEmail(input: InboundEmailDto): Promise<InboundResultDto> {
    const from = input.from.trim().toLowerCase();
    // Never answer ourselves (bounces of our own mail, loops) or automatic replies.
    const own = [this.supportAddress, addressOf(this.config.email.from).toLowerCase()];
    if (own.includes(from) || input.automatic) return { result: 'ignored', number: null };
    if (input.messageId) {
      const seen = await this.prisma.supportMessage.findUnique({
        where: { messageId: input.messageId },
        include: { thread: true },
      });
      if (seen) return { result: 'duplicate', number: seen.thread.number };
    }
    const customer = await this.prisma.user.findFirst({
      where: { email: from, managedById: null },
      select: { id: true },
    });
    const thread = await this.findThread(input, from, customer?.id ?? null);
    const text = stripQuoted(input.text);
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const t =
        thread ??
        (await tx.supportThread.create({
          data: {
            channel: 'EMAIL',
            subject: cleanSubject(input.subject),
            customerUserId: customer?.id ?? null,
            contactEmail: from,
            contactName: input.fromName?.trim().slice(0, 160) || null,
          },
        }));
      await tx.supportMessage.create({
        data: {
          threadId: t.id,
          kind: 'INBOUND',
          fromEmail: from,
          authorUserId: customer?.id ?? null,
          text,
          fullText: text === input.text.trim() ? null : input.text,
          attachments: input.attachments ?? [],
          messageId: input.messageId ?? null,
          createdAt: now,
        },
      });
      await tx.supportThread.update({
        where: { id: t.id },
        data: { status: 'OPEN', unanswered: true, lastMessageAt: now },
      });
      return { result: thread ? 'appended' : 'created', number: t.number };
    });
  }

  /**
   * The thread a reply belongs to: one of our messages it answers (In-Reply-To / References),
   * else "[#S-1042]" in the subject — only for the same sender, so a forwarded mail cannot
   * slip into someone else's conversation.
   */
  private async findThread(input: InboundEmailDto, from: string, customerId: string | null) {
    const refs = [input.inReplyTo, ...(input.references ?? [])].filter((r): r is string => !!r);
    const owns = (t: { contactEmail: string; customerUserId: string | null }) =>
      t.contactEmail === from || (!!customerId && t.customerUserId === customerId);
    if (refs.length) {
      const known = await this.prisma.supportMessage.findFirst({
        where: { messageId: { in: refs } },
        include: { thread: true },
        orderBy: { createdAt: 'desc' },
      });
      if (known && owns(known.thread)) return known.thread;
    }
    const number = threadNumberFrom(input.subject);
    if (number) {
      const t = await this.prisma.supportThread.findUnique({ where: { number } });
      if (t && owns(t)) return t;
    }
    return null;
  }

  // ── Contact form of the website ─────────────────────────────────────────────

  /**
   * Nobody has proved that the e-mail is theirs, so the conversation is never linked to a customer:
   * otherwise a stranger's message would appear in that customer's app. Staff see the address.
   */
  async fromWebsite(input: ContactFormDto): Promise<void> {
    if (input.website?.trim()) return;
    const email = input.email.trim().toLowerCase();
    const name = input.name.replace(/\s+/g, ' ').trim();
    const phone = input.phone?.trim();
    await this.prisma.supportThread.create({
      data: {
        channel: 'WEB',
        subject: cleanSubject(`Poruka sa sajta: ${name}`),
        contactEmail: email,
        contactName: name,
        messages: {
          create: {
            kind: 'INBOUND',
            fromEmail: email,
            text: phone ? `${input.message.trim()}\n\nTelefon: ${phone}` : input.message.trim(),
          },
        },
      },
    });
  }

  // ── Admin ───────────────────────────────────────────────────────────────────

  private summary(
    t: Prisma.SupportThreadGetPayload<{ include: typeof threadInclude }>,
  ): SupportThreadSummaryDto {
    const last = t.messages[0];
    return {
      id: t.id,
      number: t.number,
      channel: t.channel,
      status: t.status,
      subject: t.subject,
      contactEmail: t.contactEmail,
      contactName: t.contactName,
      customer: person(t.customer),
      assignedTo: person(t.assignedTo),
      lastMessageAt: t.lastMessageAt.toISOString(),
      unanswered: t.unanswered,
      preview: last ? last.text.replace(/\s+/g, ' ').slice(0, 140) : '',
    };
  }

  async list(staffId: string, q: SupportListQueryDto): Promise<SupportThreadSummaryDto[]> {
    const status = q.status ?? 'ACTIVE';
    const search = q.q?.trim();
    const number = search && /^s?-?\d+$/i.test(search) ? Number(search.replace(/\D/g, '')) : null;
    const rows = await this.prisma.supportThread.findMany({
      where: {
        ...(status === 'ALL'
          ? {}
          : status === 'ACTIVE'
            ? { status: { in: ['OPEN', 'WAITING_CUSTOMER'] } }
            : { status: status as 'OPEN' }),
        ...(q.who === 'mine' ? { assignedToId: staffId } : {}),
        ...(q.who === 'unassigned' ? { assignedToId: null } : {}),
        ...(search
          ? {
              OR: [
                { subject: { contains: search, mode: 'insensitive' } },
                { contactEmail: { contains: search, mode: 'insensitive' } },
                { contactName: { contains: search, mode: 'insensitive' } },
                ...(number ? [{ number }] : []),
              ],
            }
          : {}),
      },
      include: threadInclude,
      orderBy: [{ unanswered: 'desc' }, { lastMessageAt: 'desc' }],
      take: 200,
    });
    return rows.map((t) => this.summary(t));
  }

  async counts(): Promise<SupportSummaryDto> {
    const [open, unanswered] = await Promise.all([
      this.prisma.supportThread.count({ where: { status: { in: ['OPEN', 'WAITING_CUSTOMER'] } } }),
      this.prisma.supportThread.count({ where: { status: 'OPEN', unanswered: true } }),
    ]);
    return { open, unanswered };
  }

  async get(id: string): Promise<SupportThreadDto> {
    const t = await this.prisma.supportThread.findUnique({ where: { id }, include: threadInclude });
    if (!t) throw notFound();
    const messages = await this.prisma.supportMessage.findMany({
      where: { threadId: id },
      include: { author: personInclude },
      orderBy: { createdAt: 'asc' },
    });
    const customer = t.customerUserId
      ? await this.prisma.user.findUnique({
          where: { id: t.customerUserId },
          include: {
            customerProfile: true,
            orders: { orderBy: { createdAt: 'desc' }, take: 5 },
          },
        })
      : null;
    return {
      ...this.summary(t),
      messages: messages.map((m) => ({
        id: m.id,
        kind: m.kind,
        text: m.text,
        fullText: m.fullText,
        attachments: m.attachments,
        authorName: m.author ? personName(m.author) : null,
        fromEmail: m.fromEmail,
        createdAt: m.createdAt.toISOString(),
      })),
      customerDetails: customer
        ? {
            id: customer.id,
            name: personName(customer),
            email: customer.email,
            phone: customer.phoneE164,
            orders: customer.orders.map((o) => ({
              id: o.id,
              number: o.number,
              status: o.status,
              totalAmount: o.totalAmount.toFixed(2),
              createdAt: o.createdAt.toISOString(),
            })),
          }
        : null,
    };
  }

  /** Our answer: kept in the thread, e-mailed as a reply, and shown in the customer's app. */
  async reply(id: string, staffId: string, text: string, req: Request): Promise<SupportThreadDto> {
    const body = text.trim();
    await this.prisma.$transaction(async (tx) => {
      const t = await tx.supportThread.findUnique({ where: { id } });
      if (!t) throw notFound();
      const previous = await tx.supportMessage.findMany({
        where: { threadId: id, messageId: { not: null }, kind: { not: 'NOTE' } },
        orderBy: { createdAt: 'asc' },
        select: { messageId: true, kind: true },
      });
      const message = await tx.supportMessage.create({
        data: { threadId: id, kind: 'OUTBOUND', authorUserId: staffId, text: body },
      });
      const messageId = `<support.${message.id}@${this.messageDomain}>`;
      await tx.supportMessage.update({ where: { id: message.id }, data: { messageId } });
      const lastInbound = [...previous].reverse().find((m) => m.kind === 'INBOUND')?.messageId;
      const references = previous
        .map((m) => m.messageId!)
        .slice(-10)
        .join(' ');
      const link = t.customerUserId ? `${this.config.webAppUrl}/support/${t.id}` : null;
      await this.outbox.enqueue(tx, {
        userId: t.customerUserId,
        template: 'support_reply',
        to: t.contactEmail,
        from: this.config.email.supportFrom,
        headers: {
          'Message-ID': messageId,
          ...(lastInbound ? { 'In-Reply-To': lastInbound } : {}),
          ...(references ? { References: references } : {}),
        },
        email: {
          ...supportReplyEmail(await this.outbox.brand(), { number: t.number, text: body, link }),
          subject: replySubject(t.subject, t.number),
        },
      });
      if (t.customerUserId) {
        await this.center.send(tx, {
          category: 'SUPPORT',
          userId: t.customerUserId,
          template: 'support_reply',
          title: 'Odgovor podrške',
          body: body.replace(/\s+/g, ' ').slice(0, 140),
          href: '/support',
        });
      }
      await tx.supportThread.update({
        where: { id },
        data: {
          status: 'WAITING_CUSTOMER',
          unanswered: false,
          lastMessageAt: message.createdAt,
          assignedToId: t.assignedToId ?? staffId,
        },
      });
      await this.audit.record(
        {
          action: 'support.reply',
          entityType: 'SupportThread',
          entityId: id,
          actorUserId: staffId,
          after: { messageId: message.id },
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Internal note: only staff see it; the customer is not told anything. */
  async note(id: string, staffId: string, text: string): Promise<SupportThreadDto> {
    const t = await this.prisma.supportThread.findUnique({ where: { id } });
    if (!t) throw notFound();
    await this.prisma.supportMessage.create({
      data: { threadId: id, kind: 'NOTE', authorUserId: staffId, text: text.trim() },
    });
    return this.get(id);
  }

  async update(id: string, staffId: string, dto: UpdateSupportThreadDto, req: Request) {
    const t = await this.prisma.supportThread.findUnique({ where: { id } });
    if (!t) throw notFound();
    if (dto.assignedToId) {
      const ok = await this.prisma.user.findFirst({
        where: {
          id: dto.assignedToId,
          status: 'ACTIVE',
          roles: {
            some: {
              role: { permissions: { some: { permission: { code: 'support.inbox' } } } },
            },
          },
        },
      });
      if (!ok) {
        throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
          assignedToId: ['Izaberite zaposlenog koji radi u podršci.'],
        });
      }
    }
    const data = {
      ...(dto.status ? { status: dto.status } : {}),
      ...(dto.status === 'RESOLVED' ? { unanswered: false } : {}),
      ...(dto.assignedToId ? { assignedToId: dto.assignedToId } : {}),
      ...(dto.unassign ? { assignedToId: null } : {}),
    };
    await this.prisma.supportThread.update({ where: { id }, data });
    await this.audit.record({
      action: 'support.update',
      entityType: 'SupportThread',
      entityId: id,
      actorUserId: staffId,
      before: { status: t.status, assignedToId: t.assignedToId },
      after: data,
      request: req,
    });
    return this.get(id);
  }

  /** Staff who can work the inbox (for assignment). */
  async assignees() {
    const users = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        roles: {
          some: { role: { permissions: { some: { permission: { code: 'support.inbox' } } } } },
        },
      },
      select: { id: true, email: true, customerProfile: true },
      orderBy: { email: 'asc' },
    });
    return users.map((u) => ({ id: u.id, name: personName(u) }));
  }

  // ── Customer app ────────────────────────────────────────────────────────────

  private mine(t: {
    id: string;
    number: number;
    subject: string;
    status: string;
    lastMessageAt: Date;
    messages: { id: string; kind: string; text: string; attachments: string[]; createdAt: Date }[];
  }): MySupportThreadDto {
    const visible = t.messages.filter((m) => m.kind !== 'NOTE');
    return {
      id: t.id,
      number: t.number,
      subject: t.subject,
      status: t.status,
      lastMessageAt: t.lastMessageAt.toISOString(),
      answered: visible.at(-1)?.kind === 'OUTBOUND',
      messages: visible.map((m) => ({
        id: m.id,
        fromUs: m.kind === 'OUTBOUND',
        text: m.text,
        attachments: m.attachments,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async myThreads(userId: string): Promise<MySupportThreadDto[]> {
    const rows = await this.prisma.supportThread.findMany({
      where: { customerUserId: userId },
      include: { messages: { where: { kind: { not: 'NOTE' } }, orderBy: { createdAt: 'asc' } } },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
    });
    return rows.map((t) => this.mine(t));
  }

  async myThread(userId: string, id: string): Promise<MySupportThreadDto> {
    const t = await this.prisma.supportThread.findFirst({
      where: { id, customerUserId: userId },
      include: { messages: { where: { kind: { not: 'NOTE' } }, orderBy: { createdAt: 'asc' } } },
    });
    if (!t) throw notFound();
    return this.mine(t);
  }

  async create(userId: string, subject: string, text: string): Promise<MySupportThreadDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { customerProfile: true },
    });
    const t = await this.prisma.supportThread.create({
      data: {
        channel: 'APP',
        subject: cleanSubject(subject),
        customerUserId: userId,
        contactEmail: user.email.toLowerCase(),
        contactName: user.customerProfile?.displayName ?? null,
        messages: {
          create: {
            kind: 'INBOUND',
            authorUserId: userId,
            fromEmail: user.email,
            text: text.trim(),
          },
        },
      },
    });
    return this.myThread(userId, t.id);
  }

  async customerReply(userId: string, id: string, text: string): Promise<MySupportThreadDto> {
    const t = await this.prisma.supportThread.findFirst({ where: { id, customerUserId: userId } });
    if (!t) throw notFound();
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.supportMessage.create({
        data: {
          threadId: id,
          kind: 'INBOUND',
          authorUserId: userId,
          text: text.trim(),
          createdAt: now,
        },
      }),
      this.prisma.supportThread.update({
        where: { id },
        data: { status: 'OPEN', unanswered: true, lastMessageAt: now },
      }),
    ]);
    return this.myThread(userId, id);
  }
}
