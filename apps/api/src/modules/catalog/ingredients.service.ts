import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { chooseOffer, offerUnitCost, offerYield } from './calc/cost.js';
import { dec } from './calc/decimal.js';
import { toCanonical, UnitConversionError } from './calc/units.js';
import type {
  CreateIngredientDto,
  IngredientDeleteResultDto,
  IngredientDetailDto,
  IngredientOfferDto,
  IngredientPageDto,
  IngredientQueryDto,
  IngredientSummaryDto,
  PriceDto,
  SetIngredientAllergensDto,
  SetIngredientNutritionDto,
  UpdateIngredientDto,
} from './dto/ingredient.dto.js';
import { ingredientInclude, type TIngredientRow, toIngredientInfo } from './loader.js';
import { auditPicture, pictureFields } from './picture.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });
const decOrNull = (v: string | null | undefined) =>
  v === undefined ? undefined : v === null ? null : v;

export const toPriceDto = (p: {
  id: string;
  amount: Prisma.Decimal;
  vatRatePercent: Prisma.Decimal;
  validFrom: Date;
  validTo: Date | null;
  sourceDocument: string | null;
  createdAt: Date;
}): PriceDto => ({
  id: p.id,
  amount: p.amount.toFixed(2),
  vatRatePercent: p.vatRatePercent.toFixed(2),
  validFrom: p.validFrom.toISOString(),
  validTo: p.validTo?.toISOString() ?? null,
  sourceDocument: p.sourceDocument,
  createdAt: p.createdAt.toISOString(),
});

@Injectable()
export class IngredientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private summary(row: TIngredientRow): IngredientSummaryDto {
    const info = toIngredientInfo(row);
    const chosen = chooseOffer(info);
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      categoryId: row.category.id,
      categoryName: row.category.name,
      canonicalUnit: row.canonicalUnit,
      illustration: row.illustration,
      svgMarkup: row.svgMarkup,
      showInOnboarding: row.showInOnboarding,
      isActive: row.isActive,
      allergenCodes: row.allergens
        .filter((a) => a.relation !== 'CROSS_CONTACT_RISK')
        .map((a) => a.allergen.code)
        .sort(),
      hasNutrition: row.nutrition.length > 0,
      unitCost: chosen ? chosen.unitCost.toDecimalPlaces(6).toFixed(6) : null,
      costSupplier: chosen?.offer.supplierName ?? null,
      offerCount: row.supplierItems.length,
      allergensReviewedAt: row.allergensReviewedAt?.toISOString() ?? null,
    };
  }

  async list(query: IngredientQueryDto): Promise<IngredientPageDto> {
    const where: Prisma.IngredientWhereInput = {
      deletedAt: null,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.active ? { isActive: query.active === 'true' } : {}),
      ...(query.allergensUnreviewed ? { allergensReviewedAt: null } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { sku: { contains: query.search.trim(), mode: 'insensitive' } },
              {
                aliases: {
                  some: { alias: { contains: query.search.trim(), mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.ingredient.findMany({
        where,
        include: ingredientInclude(new Date()),
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.ingredient.count({ where }),
    ]);
    return {
      items: rows.map((r) => this.summary(r)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(id: string): Promise<IngredientDetailDto> {
    const now = new Date();
    const row = await this.prisma.ingredient.findUnique({
      where: { id, deletedAt: null },
      include: {
        ...ingredientInclude(now),
        aliases: { orderBy: { alias: 'asc' } },
        allergens: { include: { allergen: true }, orderBy: { allergen: { sortOrder: 'asc' } } },
        nutrition: {
          where: { isCurrent: true },
          include: {
            values: { include: { nutrient: true }, orderBy: { nutrient: { sortOrder: 'asc' } } },
          },
        },
        supplierItems: {
          where: { deletedAt: null, supplier: { deletedAt: null } },
          include: {
            supplier: { select: { id: true, name: true, status: true } },
            prices: {
              where: { validFrom: { lte: now }, OR: [{ validTo: null }, { validTo: { gt: now } }] },
              take: 1,
            },
          },
          orderBy: [{ isPreferred: 'desc' }, { createdAt: 'asc' }],
        },
        _count: { select: { recipeLines: true } },
      },
    });
    if (!row) throw notFound();
    const info = toIngredientInfo({
      ...row,
      supplierItems: row.supplierItems.filter((i) => i.isActive && i.supplier.status === 'ACTIVE'),
    });
    const nutrition = row.nutrition[0];
    const usedForCost = chooseOffer(info)?.offer.offerId ?? null;
    const offers: IngredientOfferDto[] = row.supplierItems.map((item) => {
      const price = item.prices[0];
      const edibleYield = item.edibleYield ? dec(item.edibleYield) : null;
      let unitCost: string | null = null;
      let edibleUnitCost: string | null = null;
      if (price) {
        try {
          const offer = {
            offerId: item.id,
            supplierId: item.supplier.id,
            supplierName: item.supplier.name,
            priceId: price.id,
            isPreferred: item.isPreferred,
            packQuantity: dec(item.packQuantity),
            packUnit: item.packUnit,
            amount: dec(price.amount),
            edibleYield,
          };
          const perUnit = offerUnitCost(offer, info);
          unitCost = perUnit.toDecimalPlaces(6).toFixed(6);
          edibleUnitCost = perUnit.div(offerYield(offer, info)).toDecimalPlaces(6).toFixed(6);
        } catch {
          unitCost = null;
        }
      }
      return {
        id: item.id,
        supplierId: item.supplier.id,
        supplierName: item.supplier.name,
        supplierSku: item.supplierSku,
        packQuantity: item.packQuantity.toString(),
        packUnit: item.packUnit,
        isPreferred: item.isPreferred,
        isActive: item.isActive,
        currentPrice: price ? toPriceDto(price) : null,
        unitCost,
        edibleYield: edibleYield?.toString() ?? null,
        edibleUnitCost,
        isUsedForCost: item.id === usedForCost,
      };
    });
    return {
      ...this.summary({
        ...row,
        supplierItems: row.supplierItems.filter(
          (i) => i.isActive && i.supplier.status === 'ACTIVE',
        ),
      } as TIngredientRow),
      densityGPerMl: row.densityGPerMl?.toString() ?? null,
      pieceWeightG: row.pieceWeightG?.toString() ?? null,
      defaultEdibleYield: row.defaultEdibleYield.toString(),
      description: row.description,
      aliases: row.aliases.map((a) => a.alias),
      allergens: row.allergens.map((a) => ({
        code: a.allergen.code,
        label: a.allergen.label,
        relation: a.relation,
        evidence: a.evidence,
        verifiedAt: a.verifiedAt?.toISOString() ?? null,
      })),
      nutrition: nutrition
        ? {
            version: nutrition.version,
            basis: nutrition.basis,
            source: nutrition.source,
            sourceReference: nutrition.sourceReference,
            isEstimate: nutrition.isEstimate,
            createdAt: nutrition.createdAt.toISOString(),
            values: nutrition.values.map((v) => ({
              code: v.nutrientCode,
              label: v.nutrient.label,
              unit: v.nutrient.unit,
              amount: v.amount.toString(),
            })),
          }
        : null,
      offers,
      recipeUsage: row._count.recipeLines,
      onboardingSortOrder: row.onboardingSortOrder,
    };
  }

  private async assertCategory(id: string | undefined) {
    if (!id) return;
    const category = await this.prisma.ingredientCategory.findUnique({ where: { id } });
    if (!category) throw invalid('categoryId', 'Nepoznata kategorija.');
  }

  private validateFactors(input: {
    defaultEdibleYield?: string | null;
    densityGPerMl?: string | null;
    pieceWeightG?: string | null;
  }) {
    if (input.defaultEdibleYield !== undefined && input.defaultEdibleYield !== null) {
      const y = dec(input.defaultEdibleYield);
      if (y.lte(0) || y.gt(1))
        throw invalid('defaultEdibleYield', 'Iskorišćenje mora biti između 0 i 1.');
    }
    for (const field of ['densityGPerMl', 'pieceWeightG'] as const) {
      const v = input[field];
      if (v !== undefined && v !== null && dec(v).lte(0))
        throw invalid(field, 'Vrednost mora biti veća od nule.');
    }
  }

  async create(
    dto: CreateIngredientDto,
    actorId: string,
    req: Request,
  ): Promise<IngredientDetailDto> {
    this.validateFactors(dto);
    const exists = await this.prisma.ingredient.findUnique({ where: { sku: dto.sku } });
    if (exists) throw invalid('sku', 'Namirnica sa ovom šifrom već postoji.');
    await this.assertCategory(dto.categoryId);
    const picture = pictureFields(dto);
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.ingredient.create({
        data: {
          sku: dto.sku,
          name: dto.name.trim(),
          categoryId: dto.categoryId,
          canonicalUnit: dto.canonicalUnit,
          ...picture,
          showInOnboarding: dto.showInOnboarding ?? false,
          onboardingSortOrder: dto.onboardingSortOrder ?? 100,
          densityGPerMl: dto.densityGPerMl ?? null,
          pieceWeightG: dto.pieceWeightG ?? null,
          defaultEdibleYield: dto.defaultEdibleYield ?? '1',
          description: dto.description?.trim() || null,
          aliases: dto.aliases?.length
            ? {
                create: [...new Set(dto.aliases.map((a) => a.trim()).filter(Boolean))].map(
                  (alias) => ({ alias }),
                ),
              }
            : undefined,
        },
      });
      await this.audit.record(
        {
          action: 'ingredient.create',
          entityType: 'Ingredient',
          entityId: row.id,
          actorUserId: actorId,
          after: auditPicture(dto),
          request: req,
        },
        tx,
      );
      return row;
    });
    return this.get(created.id);
  }

  async update(
    id: string,
    dto: UpdateIngredientDto,
    actorId: string,
    req: Request,
  ): Promise<IngredientDetailDto> {
    this.validateFactors(dto);
    await this.assertCategory(dto.categoryId);
    const picture = pictureFields(dto);
    const before = await this.prisma.ingredient.findUnique({
      where: { id, deletedAt: null },
      include: { _count: { select: { recipeLines: true, supplierItems: true } } },
    });
    if (!before) throw notFound();
    if (dto.canonicalUnit && dto.canonicalUnit !== before.canonicalUnit) {
      if (before._count.recipeLines > 0 || before._count.supplierItems > 0) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Osnovna jedinica se ne može menjati dok namirnicu koriste recepti ili ponude dobavljača.',
        );
      }
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.ingredient.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          categoryId: dto.categoryId,
          canonicalUnit: dto.canonicalUnit,
          ...picture,
          showInOnboarding: dto.showInOnboarding,
          onboardingSortOrder: dto.onboardingSortOrder,
          densityGPerMl: decOrNull(dto.densityGPerMl),
          pieceWeightG: decOrNull(dto.pieceWeightG),
          defaultEdibleYield: dto.defaultEdibleYield,
          description: dto.description === undefined ? undefined : dto.description?.trim() || null,
          isActive: dto.isActive,
        },
      });
      if (dto.aliases) {
        await tx.ingredientAlias.deleteMany({ where: { ingredientId: id } });
        const unique = [...new Set(dto.aliases.map((a) => a.trim()).filter(Boolean))];
        if (unique.length)
          await tx.ingredientAlias.createMany({
            data: unique.map((alias) => ({ ingredientId: id, alias })),
          });
      }
      await this.audit.record(
        {
          action: 'ingredient.update',
          entityType: 'Ingredient',
          entityId: id,
          actorUserId: actorId,
          before: auditPicture(before),
          after: auditPicture(dto),
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Deletes an ingredient (ADR 023). Refused while a recipe that is not retired uses it.
   * Without any history it is removed; otherwise (stock lots, orders, prices, old recipes)
   * it is archived: hidden everywhere, history intact.
   */
  async remove(id: string, actorId: string, req: Request): Promise<IngredientDeleteResultDto> {
    const row = await this.prisma.ingredient.findUnique({
      where: { id, deletedAt: null },
      include: {
        recipeLines: {
          where: { recipeVersion: { status: { not: 'RETIRED' } } },
          select: { recipeVersion: { select: { recipe: { select: { name: true } } } } },
        },
        _count: {
          select: { recipeLines: true, stockLots: true, supplierItems: true },
        },
      },
    });
    if (!row) throw notFound();
    if (row.recipeLines.length > 0) {
      const names = [...new Set(row.recipeLines.map((l) => l.recipeVersion.recipe.name))];
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        `Namirnicu koriste recepti: ${names.slice(0, 5).join(', ')}${names.length > 5 ? '…' : ''}. Uklonite je iz recepata ili ih povucite.`,
      );
    }
    const [procurement, purchases] = await Promise.all([
      this.prisma.procurementPlanItem.count({ where: { ingredientId: id } }),
      this.prisma.purchaseOrderLine.count({ where: { ingredientId: id } }),
    ]);
    const hasHistory =
      row._count.recipeLines +
        row._count.stockLots +
        row._count.supplierItems +
        procurement +
        purchases >
      0;
    const outcome = hasHistory ? 'ARCHIVED' : 'DELETED';
    await this.prisma.$transaction(async (tx) => {
      if (hasHistory) {
        await tx.supplierIngredient.updateMany({
          where: { ingredientId: id, deletedAt: null },
          data: { deletedAt: new Date(), isActive: false, isPreferred: false },
        });
        await tx.ingredient.update({
          where: { id },
          data: { deletedAt: new Date(), isActive: false, showInOnboarding: false },
        });
      } else {
        await tx.customerExcludedIngredient.deleteMany({ where: { ingredientId: id } });
        await tx.ingredient.delete({ where: { id } });
      }
      await this.audit.record(
        {
          action: hasHistory ? 'ingredient.archive' : 'ingredient.delete',
          entityType: 'Ingredient',
          entityId: id,
          actorUserId: actorId,
          before: { sku: row.sku, name: row.name },
          request: req,
        },
        tx,
      );
    });
    return { outcome };
  }

  /** Replaces the ingredient's allergen relations (safety data; requires allergens.review). */
  async setAllergens(
    id: string,
    dto: SetIngredientAllergensDto,
    actorId: string,
    req: Request,
  ): Promise<IngredientDetailDto> {
    const ingredient = await this.prisma.ingredient.findUnique({
      where: { id },
      include: { allergens: { include: { allergen: { select: { code: true } } } } },
    });
    if (!ingredient) throw notFound();
    const codes = dto.items.map((i) => i.allergenCode);
    if (new Set(codes).size !== codes.length)
      throw invalid('items', 'Svaki alergen može biti naveden samo jednom.');
    const allergens = await this.prisma.allergen.findMany({
      where: { code: { in: codes }, isActive: true },
    });
    if (allergens.length !== codes.length) throw invalid('items', 'Nepoznat alergen.');
    // An empty list must be a decision, never a forgotten section (ADR 017).
    if (codes.length === 0 && !dto.confirmNone)
      throw invalid('items', 'Izaberite alergene ili potvrdite da namirnica nema alergena.');
    const byCode = new Map(allergens.map((a) => [a.code, a.id]));
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.ingredientAllergen.deleteMany({ where: { ingredientId: id } });
      if (dto.items.length) {
        await tx.ingredientAllergen.createMany({
          data: dto.items.map((item) => ({
            ingredientId: id,
            allergenId: byCode.get(item.allergenCode)!,
            relation: item.relation,
            evidence: item.evidence?.trim() || null,
            verifiedAt: now,
            verifiedById: actorId,
          })),
        });
      }
      await tx.ingredient.update({
        where: { id },
        data: { allergensReviewedAt: now, allergensReviewedById: actorId },
      });
      await this.audit.record(
        {
          action: 'ingredient.allergens.set',
          entityType: 'Ingredient',
          entityId: id,
          actorUserId: actorId,
          before: ingredient.allergens.map((a) => ({
            code: a.allergen.code,
            relation: a.relation,
          })),
          after: { items: dto.items, confirmNone: codes.length === 0 },
          reason: dto.reason,
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Adds a new nutrition version and makes it current; old versions stay for history. */
  async setNutrition(
    id: string,
    dto: SetIngredientNutritionDto,
    actorId: string,
    req: Request,
  ): Promise<IngredientDetailDto> {
    const ingredient = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!ingredient) throw notFound();
    const codes = dto.values.map((v) => v.code);
    if (new Set(codes).size !== codes.length)
      throw invalid('values', 'Svaki nutrijent može biti naveden samo jednom.');
    const known = await this.prisma.nutrientDefinition.findMany({ where: { code: { in: codes } } });
    if (known.length !== codes.length) throw invalid('values', 'Nepoznat nutrijent.');
    const basisMatchesUnit =
      dto.basis === 'PER_PIECE' ||
      (dto.basis === 'PER_100G' &&
        (ingredient.canonicalUnit === 'G' ||
          ingredient.densityGPerMl ||
          ingredient.pieceWeightG)) ||
      (dto.basis === 'PER_100ML' &&
        (ingredient.canonicalUnit === 'ML' || ingredient.densityGPerMl));
    if (!basisMatchesUnit) {
      throw invalid(
        'basis',
        'Za ovu osnovu potrebna je izmerena gustina ili težina komada namirnice.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const last = await tx.ingredientNutrition.findFirst({
        where: { ingredientId: id },
        orderBy: { version: 'desc' },
      });
      await tx.ingredientNutrition.updateMany({
        where: { ingredientId: id, isCurrent: true },
        data: { isCurrent: false },
      });
      const created = await tx.ingredientNutrition.create({
        data: {
          ingredientId: id,
          version: (last?.version ?? 0) + 1,
          basis: dto.basis,
          source: dto.source.trim(),
          sourceReference: dto.sourceReference?.trim() || null,
          isEstimate: dto.isEstimate,
          isCurrent: true,
          createdById: actorId,
          values: { create: dto.values.map((v) => ({ nutrientCode: v.code, amount: v.amount })) },
        },
      });
      await this.audit.record(
        {
          action: 'ingredient.nutrition.set',
          entityType: 'Ingredient',
          entityId: id,
          actorUserId: actorId,
          after: { version: created.version, ...dto },
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Whether `quantity unit` can be expressed in this ingredient's canonical unit. */
  static assertConvertible(
    ingredient: {
      name: string;
      canonicalUnit: 'G' | 'ML' | 'PIECE';
      densityGPerMl: Prisma.Decimal | null;
      pieceWeightG: Prisma.Decimal | null;
    },
    unit: 'G' | 'KG' | 'ML' | 'L' | 'PIECE',
    field: string,
  ) {
    try {
      toCanonical(dec(1), unit, {
        canonicalUnit: ingredient.canonicalUnit,
        densityGPerMl: ingredient.densityGPerMl ? dec(ingredient.densityGPerMl) : null,
        pieceWeightG: ingredient.pieceWeightG ? dec(ingredient.pieceWeightG) : null,
      });
    } catch (error) {
      if (error instanceof UnitConversionError) {
        throw new AppException(
          'UNIT_CONVERSION_UNAVAILABLE',
          HttpStatus.UNPROCESSABLE_ENTITY,
          undefined,
          {
            [field]: [
              `${ingredient.name}: ${unit} → ${ingredient.canonicalUnit} zahteva izmerenu ${error.missing === 'densityGPerMl' ? 'gustinu' : 'težinu komada'}.`,
            ],
          },
        );
      }
      throw error;
    }
  }
}
