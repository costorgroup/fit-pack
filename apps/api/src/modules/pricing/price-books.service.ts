import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CreatePriceBookDto,
  MarginDto,
  FillPricesDto,
  PackagePriceInputDto,
  PriceBookDetailDto,
  PriceBookSummaryDto,
  PublishPriceBookDto,
  UpdatePriceBookDto,
} from './dto/pricing.dto.js';
import { isOfferedCombo, MODE_ORDER, OFFERED_DAYS } from './labels.js';
import { MarginService, type TPackageShape } from './margin.service.js';
import { mealDays } from './calc/duration.js';
import { PRICE_GROUPS } from './calc/price-group.js';
import { dec } from '../catalog/calc/decimal.js';
import { CALORIE_TIERS } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const notDraft = () =>
  new AppException(
    'CONFLICT',
    HttpStatus.CONFLICT,
    'Objavljen cenovnik se ne menja. Napravite novi nacrt (kopiju).',
  );

const bookInclude = {
  city: true,
  _count: { select: { prices: true } },
} satisfies Prisma.PriceBookInclude;

/** Effective published book of a city at an instant (at most one by construction). */
export const effectivePriceBook = (db: TDb, cityId: string, at: Date) =>
  db.priceBook.findFirst({
    where: {
      cityId,
      status: 'PUBLISHED',
      effectiveFrom: { lte: at },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: at } }],
    },
    orderBy: { effectiveFrom: 'desc' },
  });

/**
 * Price books (spec §7.4, §8.3, ADR 008): drafts are edited freely with live margins;
 * publishing freezes the book, closes its predecessor and requires a reason (and the
 * `pricing.override_margin` permission) when any price is below the margin floor.
 */
@Injectable()
export class PriceBooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly margins: MarginService,
  ) {}

  private summary = (
    b: Prisma.PriceBookGetPayload<{ include: typeof bookInclude }>,
    now: Date,
  ): PriceBookSummaryDto => ({
    id: b.id,
    cityId: b.cityId,
    cityName: b.city.name,
    name: b.name,
    status: b.status,
    effectiveFrom: b.effectiveFrom?.toISOString() ?? null,
    effectiveTo: b.effectiveTo?.toISOString() ?? null,
    isCurrent:
      b.status === 'PUBLISHED' &&
      !!b.effectiveFrom &&
      b.effectiveFrom <= now &&
      (!b.effectiveTo || b.effectiveTo > now),
    priceCount: b._count.prices,
    publishedAt: b.publishedAt?.toISOString() ?? null,
  });

  async list(): Promise<PriceBookSummaryDto[]> {
    const rows = await this.prisma.priceBook.findMany({
      include: bookInclude,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
    });
    const now = new Date();
    return rows.map((b) => this.summary(b, now));
  }

  private packageShapes = async (
    db: TDb,
  ): Promise<Map<string, TPackageShape & { name: string }>> => {
    const rows = await db.packageTemplate.findMany({
      include: { slots: { include: { mealSlot: true } } },
    });
    return new Map(
      rows.map((p) => [
        p.id,
        {
          id: p.id,
          name: p.name,
          slots: p.slots.map((s) => ({
            mealSlotId: s.mealSlotId,
            quantity: s.quantity,
            mealCategory: s.mealSlot.mealCategory,
          })),
        },
      ]),
    );
  };

  async get(id: string, asOf = new Date()): Promise<PriceBookDetailDto> {
    const book = await this.prisma.priceBook.findUnique({
      where: { id },
      include: {
        ...bookInclude,
        prices: {
          include: { packageTemplate: true, duration: true },
          orderBy: [
            { packageTemplate: { displayRank: 'asc' } },
            { duration: { consumptionDays: 'asc' } },
            { daysPerWeek: 'asc' },
            { deliveryMode: 'asc' },
            { portionTier: 'asc' },
            { priceGroup: 'asc' },
          ],
        },
        zoneSurcharges: true,
      },
    });
    if (!book) throw notFound();
    const [ctx, shapes, zones] = await Promise.all([
      this.margins.context(book.cityId, asOf),
      this.packageShapes(this.prisma),
      this.prisma.deliveryZone.findMany({
        where: { serviceArea: { cityId: book.cityId } },
        orderBy: { name: 'asc' },
      }),
    ]);
    const prices = book.prices.map((p) => ({
      id: p.id,
      packageTemplateId: p.packageTemplateId,
      packageName: p.packageTemplate.name,
      durationId: p.durationId,
      durationLabel: p.duration.label,
      consumptionDays: mealDays(p.duration, p.daysPerWeek),
      portionTier: p.portionTier,
      deliveryMode: p.deliveryMode,
      daysPerWeek: p.daysPerWeek,
      priceGroup: p.priceGroup,
      grossAmount: p.grossAmount.toFixed(2),
      vatRatePercent: p.vatRatePercent.toFixed(2),
      margin: this.margins.evaluate(
        shapes.get(p.packageTemplateId)!,
        {
          grossAmount: p.grossAmount.toString(),
          vatRatePercent: p.vatRatePercent.toString(),
          portionTier: p.portionTier,
          priceGroup: p.priceGroup,
          durationDays: mealDays(p.duration, p.daysPerWeek),
          daysPerWeek: p.daysPerWeek,
          deliveryMode: p.deliveryMode,
        },
        ctx,
      ),
    }));
    const count = (status: MarginDto['status']) =>
      prices.filter((p) => p.margin.status === status).length;
    return {
      ...this.summary(book, new Date()),
      defaultVatRatePercent: book.defaultVatRatePercent.toFixed(2),
      notes: book.notes,
      publishOverrideReason: book.publishOverrideReason,
      prices,
      surcharges: zones.map((z) => ({
        deliveryZoneId: z.id,
        zoneName: z.name,
        amountPerDrop:
          book.zoneSurcharges.find((s) => s.deliveryZoneId === z.id)?.amountPerDrop.toFixed(2) ??
          null,
      })),
      costBasis: await this.margins.costBasis(ctx),
      marginSummary: {
        ok: count('OK'),
        belowMin: count('BELOW_MIN'),
        loss: count('LOSS'),
        unknown: count('COST_UNKNOWN'),
      },
    };
  }

  private draft = async (db: TDb, id: string) => {
    const book = await db.priceBook.findUnique({ where: { id } });
    if (!book) throw notFound();
    if (book.status !== 'DRAFT') throw notDraft();
    return book;
  };

  async create(dto: CreatePriceBookDto, actorId: string, req: Request) {
    if (!(await this.prisma.city.findUnique({ where: { id: dto.cityId } }))) throw notFound();
    const book = await this.prisma.$transaction(async (tx) => {
      const source = dto.cloneFromId
        ? await tx.priceBook.findUnique({
            where: { id: dto.cloneFromId },
            include: { prices: true, zoneSurcharges: true },
          })
        : null;
      // Another city's book may seed a new city's prices (Phase 8); its zone surcharges belong
      // to that city's zones and are not copied.
      if (dto.cloneFromId && !source) throw notFound();
      const created = await tx.priceBook.create({
        data: {
          cityId: dto.cityId,
          name: dto.name.trim(),
          defaultVatRatePercent: dto.defaultVatRatePercent,
          clonedFromId: source?.id ?? null,
          createdById: actorId,
        },
      });
      if (source) {
        // Combinations no longer offered (ADR 026, ADR 038) are not copied.
        await tx.packagePrice.createMany({
          data: source.prices
            .filter(isOfferedCombo)
            .map(({ id: _id, priceBookId: _book, ...p }) => ({
              ...p,
              priceBookId: created.id,
            })),
        });
        await tx.zoneSurcharge.createMany({
          data: (source.cityId === dto.cityId ? source.zoneSurcharges : []).map(
            ({ id: _id, priceBookId: _book, ...s }) => ({
              ...s,
              priceBookId: created.id,
            }),
          ),
        });
      }
      await this.audit.record(
        {
          action: 'price_book.create',
          entityType: 'PriceBook',
          entityId: created.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
      return created;
    });
    return this.get(book.id);
  }

  async update(id: string, dto: UpdatePriceBookDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const before = await this.draft(tx, id);
      await tx.priceBook.update({ where: { id }, data: dto });
      await this.audit.record(
        {
          action: 'price_book.update',
          entityType: 'PriceBook',
          entityId: id,
          actorUserId: actorId,
          before: { name: before.name, vat: before.defaultVatRatePercent, notes: before.notes },
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  private validateInput = async (db: TDb, dto: PackagePriceInputDto) => {
    const [pkg, duration] = await Promise.all([
      db.packageTemplate.findUnique({ where: { id: dto.packageTemplateId } }),
      db.planDuration.findUnique({ where: { id: dto.durationId } }),
    ]);
    if (!pkg || !duration) throw notFound();
    if (Number(dto.grossAmount) <= 0) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        grossAmount: ['Cena mora biti veća od nule.'],
      });
    }
  };

  async upsertPrice(id: string, dto: PackagePriceInputDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const book = await this.draft(tx, id);
      await this.validateInput(tx, dto);
      const key = {
        priceBookId: id,
        packageTemplateId: dto.packageTemplateId,
        durationId: dto.durationId,
        portionTier: dto.portionTier,
        deliveryMode: dto.deliveryMode,
        daysPerWeek: dto.daysPerWeek,
        priceGroup: dto.priceGroup ?? 'STANDARD',
      };
      const vatRatePercent = dto.vatRatePercent ?? book.defaultVatRatePercent.toString();
      await tx.packagePrice.upsert({
        where: { combo: key },
        create: { ...key, grossAmount: dto.grossAmount, vatRatePercent },
        update: { grossAmount: dto.grossAmount, vatRatePercent },
      });
      await this.audit.record(
        {
          action: 'price_book.price.set',
          entityType: 'PriceBook',
          entityId: id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  async removePrice(priceId: string, actorId: string, req: Request) {
    const price = await this.prisma.packagePrice.findUnique({ where: { id: priceId } });
    if (!price) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      await this.draft(tx, price.priceBookId);
      await tx.packagePrice.delete({ where: { id: priceId } });
      await this.audit.record(
        {
          action: 'price_book.price.remove',
          entityType: 'PriceBook',
          entityId: price.priceBookId,
          actorUserId: actorId,
          before: { ...price, grossAmount: price.grossAmount.toFixed(2) },
          request: req,
        },
        tx,
      );
    });
    return this.get(price.priceBookId);
  }

  async setSurcharge(id: string, zoneId: string, amount: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const book = await this.draft(tx, id);
      const zone = await tx.deliveryZone.findFirst({
        where: { id: zoneId, serviceArea: { cityId: book.cityId } },
      });
      if (!zone) throw notFound();
      await tx.zoneSurcharge.upsert({
        where: { priceBookId_deliveryZoneId: { priceBookId: id, deliveryZoneId: zoneId } },
        create: { priceBookId: id, deliveryZoneId: zoneId, amountPerDrop: amount },
        update: { amountPerDrop: amount },
      });
      await this.audit.record(
        {
          action: 'price_book.surcharge.set',
          entityType: 'PriceBook',
          entityId: id,
          actorUserId: actorId,
          after: { zoneId, amount },
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Prices for every combination on offer from costs and a target margin (ADR 038): five calorie
   * levels multiply the combinations beyond what anyone would type in. Each stays editable, and
   * none goes below the kitchen's minimum margin. Combinations without known costs are left out.
   */
  async fill(id: string, dto: FillPricesDto, actorId: string, req: Request) {
    const book = await this.draft(this.prisma, id);
    const [ctx, shapes, packages, durations] = await Promise.all([
      this.margins.context(book.cityId, new Date()),
      this.packageShapes(this.prisma),
      this.prisma.packageTemplate.findMany({ where: { status: 'ACTIVE' } }),
      this.prisma.planDuration.findMany({ where: { isActive: true } }),
    ]);
    const invalid = (field: string, message: string) =>
      new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        [field]: [message],
      });
    if (!ctx.assumptions) {
      throw invalid('targetMarginPercent', 'Kuhinja nema pretpostavke troškova.');
    }
    const minimum = ctx.assumptions.minContributionMarginPercent;
    const target = dec(dto.targetMarginPercent);
    if (target.lt(minimum)) {
      throw invalid('targetMarginPercent', `Marža ne može biti ispod ${minimum.toFixed(0)}%.`);
    }
    const targetCtx = {
      reference: ctx.reference,
      assumptions: { ...ctx.assumptions, minContributionMarginPercent: target },
    };
    const discount = dec(dto.longPlanDiscountPercent ?? 0);
    if (discount.gte(100)) throw invalid('longPlanDiscountPercent', 'Popust mora biti ispod 100%.');
    const vatRatePercent = dec(book.defaultVatRatePercent);
    const rows: Prisma.PackagePriceCreateManyInput[] = [];
    for (const pkg of packages) {
      const shape = shapes.get(pkg.id)!;
      for (const duration of durations) {
        for (const portionTier of CALORIE_TIERS) {
          for (const deliveryMode of MODE_ORDER) {
            for (const [daysPerWeek, priceGroup] of OFFERED_DAYS.flatMap((d) =>
              PRICE_GROUPS.map((g) => [d, g] as const),
            )) {
              const durationDays = mealDays(duration, daysPerWeek);
              const price = { vatRatePercent, portionTier, priceGroup, durationDays };
              const counts = this.margins.counts(
                shape,
                { durationDays, daysPerWeek, deliveryMode },
                ctx,
              );
              const list = this.margins.minGross(shape, price, counts, targetCtx);
              const floor = this.margins.minGross(shape, price, counts, ctx);
              if (!floor) continue;
              if (!list) throw invalid('targetMarginPercent', 'Tolika marža nije moguća uz PDV.');
              const wanted =
                (duration.weeks ?? 0) >= 3 ? list.times(dec(100).minus(discount)).div(100) : list;
              rows.push({
                priceBookId: id,
                packageTemplateId: pkg.id,
                durationId: duration.id,
                portionTier,
                deliveryMode,
                daysPerWeek,
                priceGroup,
                grossAmount: (wanted.gt(floor) ? wanted : floor)
                  .div(10)
                  .ceil()
                  .times(10)
                  .toFixed(2),
                vatRatePercent: vatRatePercent.toFixed(2),
              });
            }
          }
        }
      }
    }
    if (rows.length === 0) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Nema poznatih troškova: svaka vrsta obroka mora imati odobren recept sa porcijama po kalorijama.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await this.draft(tx, id);
      if (dto.overwrite) {
        await tx.packagePrice.deleteMany({
          where: {
            priceBookId: id,
            packageTemplateId: { in: packages.map((p) => p.id) },
            durationId: { in: durations.map((d) => d.id) },
            portionTier: { in: [...CALORIE_TIERS] },
          },
        });
      }
      const created = await tx.packagePrice.createMany({ data: rows, skipDuplicates: true });
      await this.audit.record(
        {
          action: 'price_book.fill',
          entityType: 'PriceBook',
          entityId: id,
          actorUserId: actorId,
          after: { ...dto, prices: created.count },
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Margin of a price before saving it (instant feedback in the editor). */
  async preview(id: string, dto: PackagePriceInputDto): Promise<MarginDto> {
    const book = await this.prisma.priceBook.findUnique({ where: { id } });
    if (!book) throw notFound();
    await this.validateInput(this.prisma, dto);
    const [ctx, shapes, duration] = await Promise.all([
      this.margins.context(book.cityId, new Date()),
      this.packageShapes(this.prisma),
      this.prisma.planDuration.findUniqueOrThrow({ where: { id: dto.durationId } }),
    ]);
    return this.margins.evaluate(
      shapes.get(dto.packageTemplateId)!,
      {
        grossAmount: dto.grossAmount,
        vatRatePercent: dto.vatRatePercent ?? book.defaultVatRatePercent.toString(),
        portionTier: dto.portionTier,
        priceGroup: dto.priceGroup ?? 'STANDARD',
        durationDays: mealDays(duration, dto.daysPerWeek),
        daysPerWeek: dto.daysPerWeek,
        deliveryMode: dto.deliveryMode,
      },
      ctx,
    );
  }

  async publish(
    id: string,
    dto: PublishPriceBookDto,
    principal: { userId: string; permissions: ReadonlySet<string> },
    req: Request,
  ) {
    const now = new Date();
    const effectiveFrom = new Date(dto.effectiveFrom);
    if (effectiveFrom.getTime() < now.getTime() - 60_000) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        effectiveFrom: ['Cenovnik važi od sada ili od budućeg trenutka, nikad unazad.'],
      });
    }
    const start = effectiveFrom < now ? now : effectiveFrom;
    await this.prisma.$transaction(async (tx) => {
      const book = await this.draft(tx, id);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'price-book:' + book.cityId}))`;
      const detail = await this.get(id, now);
      const problems: string[] = [];
      if (detail.prices.length === 0) problems.push('Cenovnik nema nijednu cenu.');
      const flagged = detail.prices.filter((p) => p.margin.status !== 'OK');
      if (flagged.length > 0) {
        if (!principal.permissions.has('pricing.override_margin')) {
          problems.push(
            `${flagged.length} cena je ispod minimalne marže, sa gubitkom ili bez poznatog troška. Objava zahteva posebnu dozvolu.`,
          );
        } else if (!dto.overrideReason?.trim()) {
          problems.push(
            `${flagged.length} cena je ispod minimalne marže ili bez poznatog troška — upišite obrazloženje.`,
          );
        }
      }
      const open = await tx.priceBook.findFirst({
        where: { cityId: book.cityId, status: 'PUBLISHED', effectiveTo: null },
      });
      if (open && open.effectiveFrom && open.effectiveFrom >= start) {
        problems.push('Novi cenovnik mora početi posle početka važećeg cenovnika.');
      }
      if (problems.length) {
        throw new AppException(
          'PUBLISH_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          problems.join(' '),
        );
      }
      if (open) {
        await tx.priceBook.update({ where: { id: open.id }, data: { effectiveTo: start } });
      }
      const evaluation = {
        asOf: now.toISOString(),
        costBasis: detail.costBasis,
        marginSummary: detail.marginSummary,
        prices: detail.prices.map((p) => ({
          id: p.id,
          grossAmount: p.grossAmount,
          status: p.margin.status,
          contributionPercent: p.margin.contributionPercent,
          minGross: p.margin.minGross,
        })),
      };
      await tx.priceBook.update({
        where: { id },
        data: {
          status: 'PUBLISHED',
          effectiveFrom: start,
          publishedAt: now,
          publishedById: principal.userId,
          publishOverrideReason: flagged.length ? dto.overrideReason!.trim() : null,
          publishEvaluation: evaluation as unknown as Prisma.InputJsonValue,
        },
      });
      await this.audit.record(
        {
          action: 'price_book.publish',
          entityType: 'PriceBook',
          entityId: id,
          actorUserId: principal.userId,
          after: {
            effectiveFrom: start.toISOString(),
            supersedes: open?.id ?? null,
            flagged: flagged.length,
          },
          reason: flagged.length ? dto.overrideReason : null,
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  async archive(id: string, reason: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      await this.draft(tx, id);
      await tx.priceBook.update({ where: { id }, data: { status: 'ARCHIVED' } });
      await this.audit.record(
        {
          action: 'price_book.archive',
          entityType: 'PriceBook',
          entityId: id,
          actorUserId: actorId,
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }
}
