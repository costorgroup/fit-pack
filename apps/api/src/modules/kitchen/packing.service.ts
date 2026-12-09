import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  fromDbDate,
  minuteLabel,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { LabelDto, ManifestDto } from './dto/kitchen.dto.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

const manifestInclude = {
  units: {
    include: { productionBatch: { include: { recipeVersion: { include: { recipe: true } } } } },
    orderBy: [{ consumptionDayId: 'asc' }, { code: 'asc' }],
  },
} satisfies Prisma.PackingManifestInclude;

type TManifestRow = Prisma.PackingManifestGetPayload<{ include: typeof manifestInclude }>;

/**
 * Packing verification (spec §7.6, §12.4): every unit is scanned into its customer's box.
 * A unit from another box, past its use-by, or carrying one of the customer's current
 * allergens is refused. Verified boxes move their days to PACKED.
 */
@Injectable()
export class PackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async toDtos(db: TDb, rows: TManifestRow[]): Promise<ManifestDto[]> {
    if (rows.length === 0) return [];
    const subs = await db.subscription.findMany({
      where: { id: { in: [...new Set(rows.map((m) => m.subscriptionId))] } },
      include: { order: true, user: { include: { customerProfile: true } } },
    });
    const windows = await db.deliveryWindowTemplate.findMany({
      where: { id: { in: [...new Set(rows.map((m) => m.windowTemplateId))] } },
    });
    const userIds = [...new Set(rows.map((m) => m.userId))];
    const allergens = await db.customerAllergen.findMany({
      where: { userId: { in: userIds } },
      include: { allergen: true },
    });
    const units = rows.flatMap((m) => m.units);
    const selections = await db.mealSelection.findMany({
      where: { id: { in: [...new Set(units.map((u) => u.mealSelectionId))] } },
      include: { mealSlot: true, consumptionDay: true },
    });
    return rows.map((m) => {
      const sub = subs.find((s) => s.id === m.subscriptionId)!;
      const w = windows.find((x) => x.id === m.windowTemplateId);
      return {
        id: m.id,
        deliveryDate: fromDbDate(m.deliveryDate),
        windowLabel: w ? `${minuteLabel(w.startMinute)}–${minuteLabel(w.endMinute)}` : '',
        customer: sub.user.customerProfile?.displayName ?? sub.user.email,
        orderNumber: sub.order.number,
        status: m.status,
        unitCount: m.units.filter((u) => u.status !== 'DISCARDED').length,
        verifiedCount: m.units.filter((u) => u.status === 'VERIFIED').length,
        customerAllergens: allergens
          .filter((a) => a.userId === m.userId)
          .map((a) => a.allergen.label)
          .sort((a, b) => a.localeCompare(b, 'sr')),
        units: m.units.map((u) => {
          const s = selections.find((x) => x.id === u.mealSelectionId);
          return {
            code: u.code,
            mealName: u.productionBatch.recipeVersion.recipe.name,
            slotLabel: s?.mealSlot.label ?? '',
            consumptionDate: s ? fromDbDate(s.consumptionDay.localDate) : '',
            status: u.status,
            allergens: u.allergens,
            useByAt: u.useByAt?.toISOString() ?? null,
            batchCode: u.productionBatch.code,
          };
        }),
      };
    });
  }

  async manifests(kitchenId: string, date: TLocalDate): Promise<ManifestDto[]> {
    const rows = await this.prisma.packingManifest.findMany({
      where: { kitchenId, deliveryDate: toDbDate(date) },
      include: manifestInclude,
      orderBy: { createdAt: 'asc' },
    });
    return this.toDtos(this.prisma, rows);
  }

  async manifest(id: string): Promise<ManifestDto> {
    const row = await this.prisma.packingManifest.findUnique({
      where: { id },
      include: manifestInclude,
    });
    if (!row) throw notFound();
    return (await this.toDtos(this.prisma, [row]))[0]!;
  }

  /** Scans one unit into a box; idempotent for an already verified unit of that box. */
  async scan(
    manifestId: string,
    code: string,
    actorId: string,
    req: Request,
  ): Promise<ManifestDto> {
    const wrong = (message: string) =>
      new AppException('WRONG_PACKAGE', HttpStatus.UNPROCESSABLE_ENTITY, message);
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "packing_manifest" WHERE "id" = ${manifestId}::uuid FOR UPDATE`;
      const manifest = await tx.packingManifest.findUnique({ where: { id: manifestId } });
      if (!manifest) throw notFound();
      const unit = await tx.packageUnit.findUnique({ where: { code: code.trim().toUpperCase() } });
      if (!unit) throw wrong('Nepoznat kod obroka.');
      if (unit.manifestId !== manifestId)
        throw wrong('Ovaj obrok pripada drugoj kutiji. Ne pakujte ga ovde.');
      if (unit.status === 'DISCARDED') throw wrong('Ovaj obrok je otpisan.');
      if (unit.status === 'VERIFIED') return;
      if (unit.useByAt && unit.useByAt.getTime() <= Date.now())
        throw wrong('Obroku je istekao rok upotrebe.');
      const selection = await tx.mealSelection.findUnique({ where: { id: unit.mealSelectionId } });
      if (selection?.status !== 'SELECTED') {
        throw new AppException(
          'ALLERGEN_RESTRICTION',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Obrok je na proveri bezbednosti i ne sme u kutiju dok osoblje ne odluči.',
        );
      }
      const customerAllergens = await tx.customerAllergen.findMany({
        where: { userId: manifest.userId },
        include: { allergen: true },
      });
      const conflict = customerAllergens.filter((a) => unit.allergens.includes(a.allergen.code));
      if (conflict.length > 0) {
        throw new AppException(
          'ALLERGEN_RESTRICTION',
          HttpStatus.UNPROCESSABLE_ENTITY,
          `Kupac ne sme da dobije ovaj obrok: ${conflict.map((a) => a.allergen.label).join(', ')}.`,
        );
      }
      await tx.packageUnit.update({
        where: { id: unit.id },
        data: { status: 'VERIFIED', verifiedAt: new Date(), verifiedById: actorId },
      });

      const open = await tx.packageUnit.count({ where: { manifestId, status: 'PACKED' } });
      if (open === 0) {
        await tx.packingManifest.update({
          where: { id: manifestId },
          data: { status: 'VERIFIED', verifiedAt: new Date(), verifiedById: actorId },
        });
      }
      await this.markDayPacked(tx, unit.consumptionDayId);
      const batchOpen = await tx.packageUnit.count({
        where: { productionBatchId: unit.productionBatchId, status: 'PACKED' },
      });
      if (batchOpen === 0) {
        await tx.productionBatch.updateMany({
          where: { id: unit.productionBatchId, status: 'PACKED' },
          data: { status: 'RELEASED', version: { increment: 1 } },
        });
      }
      await this.audit.record(
        {
          action: 'packing.verify',
          entityType: 'PackageUnit',
          entityId: unit.id,
          actorUserId: actorId,
          after: { code: unit.code, manifestId },
          request: req,
        },
        tx,
      );
    });
    return this.manifest(manifestId);
  }

  /** A day is PACKED when every portion of every selected meal is verified in its box. */
  private async markDayPacked(tx: TDb, consumptionDayId: string) {
    const selections = await tx.mealSelection.findMany({ where: { consumptionDayId } });
    for (const s of selections) {
      const verified = await tx.packageUnit.count({
        where: { mealSelectionId: s.id, status: 'VERIFIED' },
      });
      if (verified < s.quantity) return;
    }
    await tx.consumptionDay.updateMany({
      where: { id: consumptionDayId, status: 'IN_PRODUCTION' },
      data: { status: 'PACKED', version: { increment: 1 } },
    });
  }

  /** Printable label data for every unit in a box (rendered with Code 39 in the admin). */
  async labels(manifestId: string): Promise<LabelDto[]> {
    const manifest = await this.prisma.packingManifest.findUnique({
      where: { id: manifestId },
      include: {
        units: {
          include: {
            productionBatch: { include: { recipeVersion: { include: { recipe: true } } } },
          },
          orderBy: { code: 'asc' },
        },
      },
    });
    if (!manifest) throw notFound();
    const [dto] = await this.toDtos(this.prisma, [manifest as TManifestRow]);
    const kitchen = await this.prisma.kitchen.findUniqueOrThrow({
      where: { id: manifest.kitchenId },
    });
    const allergenLabels = new Map(
      (await this.prisma.allergen.findMany()).map((a) => [a.code, a.label] as const),
    );
    return manifest.units
      .filter((u) => u.status !== 'DISCARDED')
      .map((u) => {
        const unit = dto!.units.find((x) => x.code === u.code)!;
        const version = u.productionBatch.recipeVersion;
        return {
          code: u.code,
          mealName: version.recipe.name,
          customer: dto!.customer,
          orderNumber: dto!.orderNumber,
          consumptionDate: unit.consumptionDate,
          deliveryDate: dto!.deliveryDate,
          useByAt: u.useByAt?.toISOString() ?? null,
          allergens: u.allergens.map((c) => allergenLabels.get(c) ?? c),
          storage: version.storageInstructions,
          reheating: version.reheatingInstructions,
          batchCode: u.productionBatch.code,
          kitchenName: kitchen.name,
        };
      });
  }
}
