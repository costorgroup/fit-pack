import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from './calc/decimal.js';
import type {
  ApproveVersionDto,
  CreateRecipeDto,
  RecipeAnalysisDto,
  RecipeDetailDto,
  RecipePageDto,
  RecipeQueryDto,
  RecipeSummaryDto,
  RecipeVersionDto,
  SaveDraftDto,
  SubRecipeOptionDto,
  UpdateRecipeDto,
  VersionSummaryDto,
} from './dto/recipe.dto.js';
import { IngredientsService } from './ingredients.service.js';
import { reachableRecipeIds } from './loader.js';
import { mealPhotoPath } from './photo.js';
import { auditPicture, pictureFields } from './picture.js';
import { analyzeRecipeVersion, approvalProblems, approveVersion } from './recipe-analysis.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const invalid = (fieldErrors: Record<string, string[]>) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, fieldErrors);
const notEditable = () => new AppException('RECIPE_NOT_EDITABLE', HttpStatus.CONFLICT);

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/đ/g, 'dj')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100) || 'recept';

const versionSummary = (v: {
  id: string;
  version: number;
  status: VersionSummaryDto['status'];
  createdAt: Date;
  submittedAt: Date | null;
  approvedAt: Date | null;
  retiredAt: Date | null;
}): VersionSummaryDto => ({
  id: v.id,
  version: v.version,
  status: v.status,
  createdAt: v.createdAt.toISOString(),
  submittedAt: v.submittedAt?.toISOString() ?? null,
  approvedAt: v.approvedAt?.toISOString() ?? null,
  retiredAt: v.retiredAt?.toISOString() ?? null,
});

@Injectable()
export class RecipesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: RecipeQueryDto): Promise<RecipePageDto> {
    const where: Prisma.RecipeWhereInput = {
      ...(query.mealCategory ? { mealCategory: query.mealCategory } : {}),
      ...(query.search?.trim()
        ? { name: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.recipe.findMany({
        where,
        include: {
          versions: {
            orderBy: { version: 'desc' },
            include: {
              _count: { select: { lines: true, steps: true } },
              costSnapshots: {
                where: { portion: { tier: 'STANDARD' } },
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          },
        },
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.recipe.count({ where }),
    ]);
    const items = rows.map((r): RecipeSummaryDto => {
      const approved = r.versions.find((v) => v.status === 'APPROVED') ?? null;
      return {
        id: r.id,
        slug: r.slug,
        name: r.name,
        mealCategory: r.mealCategory,
        illustration: r.illustration,
        svgMarkup: r.svgMarkup,
        photoPath: mealPhotoPath(r),
        lineCount: r.versions[0]!._count.lines,
        stepCount: r.versions[0]!._count.steps,
        approvedVersion: approved ? versionSummary(approved) : null,
        latestVersion: versionSummary(r.versions[0]!),
        approvedMaterialCost: approved?.costSnapshots[0]?.materialCost.toFixed(2) ?? null,
        updatedAt: r.updatedAt.toISOString(),
      };
    });
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string): Promise<RecipeDetailDto> {
    const r = await this.prisma.recipe.findUnique({
      where: { id },
      include: { versions: { orderBy: { version: 'desc' } } },
    });
    if (!r) throw notFound();
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      nameEn: r.nameEn,
      description: r.description,
      mealCategory: r.mealCategory,
      illustration: r.illustration,
      svgMarkup: r.svgMarkup,
      photoPath: mealPhotoPath(r),
      photoCredit: r.photoCredit,
      canDelete: r.versions.every((v) => v.status === 'DRAFT'),
      versions: r.versions.map(versionSummary),
    };
  }

  /** Name, meal type, description and picture (not versioned: no effect on costs). */
  async update(
    id: string,
    dto: UpdateRecipeDto,
    actorId: string,
    req: Request,
  ): Promise<RecipeDetailDto> {
    const before = await this.prisma.recipe.findUnique({ where: { id } });
    if (!before) throw notFound();
    const picture = pictureFields(dto);
    await this.prisma.$transaction(async (tx) => {
      await tx.recipe.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          nameEn: dto.nameEn === undefined ? undefined : dto.nameEn?.trim() || null,
          mealCategory: dto.mealCategory,
          description: dto.description === undefined ? undefined : dto.description?.trim() || null,
          ...picture,
        },
      });
      await this.audit.record(
        {
          action: 'recipe.update',
          entityType: 'Recipe',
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
   * Deletes a recipe that never left draft. Anything ever submitted or approved is history
   * (snapshots, menus, orders): such recipes are retired instead (ADR 024).
   */
  async remove(id: string, actorId: string, req: Request): Promise<void> {
    const recipe = await this.prisma.recipe.findUnique({
      where: { id },
      include: { versions: { select: { id: true, status: true } } },
    });
    if (!recipe) throw notFound();
    if (recipe.versions.some((v) => v.status !== 'DRAFT')) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Recept ima verziju koja je poslata na pregled ili odobrena, pa se ne briše. Povucite odobrenu verziju.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.recipeVersion.deleteMany({ where: { recipeId: id } });
      await tx.recipe.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'recipe.delete',
          entityType: 'Recipe',
          entityId: id,
          actorUserId: actorId,
          before: { name: recipe.name, versions: recipe.versions.length },
          request: req,
        },
        tx,
      );
    });
  }

  /** Throws away a draft version when another version remains (the recipe stays). */
  async discardDraft(versionId: string, actorId: string, req: Request): Promise<RecipeDetailDto> {
    const version = await this.prisma.recipeVersion.findUnique({
      where: { id: versionId },
      include: { recipe: { include: { _count: { select: { versions: true } } } } },
    });
    if (!version) throw notFound();
    if (version.status !== 'DRAFT') throw notEditable();
    if (version.recipe._count.versions < 2) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Ovo je jedina verzija recepta. Obrišite ceo recept ako vam ne treba.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.recipeVersion.delete({ where: { id: versionId } });
      await this.audit.record(
        {
          action: 'recipe.version.discard',
          entityType: 'RecipeVersion',
          entityId: versionId,
          actorUserId: actorId,
          before: { recipeId: version.recipeId, version: version.version },
          request: req,
        },
        tx,
      );
    });
    return this.get(version.recipeId);
  }

  /** New recipe with an empty version 1 draft (STANDARD portion ×1, one serving). */
  async create(dto: CreateRecipeDto, actorId: string, req: Request): Promise<RecipeDetailDto> {
    const base = dto.slug ?? slugify(dto.name);
    let slug = base;
    for (let n = 2; await this.prisma.recipe.findUnique({ where: { slug } }); n += 1)
      slug = `${base}-${n}`;
    const picture = pictureFields(dto);
    const recipe = await this.prisma.$transaction(async (tx) => {
      const created = await tx.recipe.create({
        data: {
          slug,
          name: dto.name.trim(),
          nameEn: dto.nameEn?.trim() || null,
          description: dto.description?.trim() || null,
          mealCategory: dto.mealCategory,
          ...picture,
          createdById: actorId,
          versions: {
            create: {
              version: 1,
              plannedServingCount: 1,
              createdById: actorId,
              portions: { create: { tier: 'STANDARD', multiplier: '1' } },
            },
          },
        },
      });
      await this.audit.record(
        {
          action: 'recipe.create',
          entityType: 'Recipe',
          entityId: created.id,
          actorUserId: actorId,
          after: auditPicture(dto),
          request: req,
        },
        tx,
      );
      return created;
    });
    return this.get(recipe.id);
  }

  /** Copies the newest version into a new draft (only one open draft/review at a time). */
  async newVersion(recipeId: string, actorId: string, req: Request): Promise<RecipeVersionDto> {
    const latest = await this.prisma.recipeVersion.findFirst({
      where: { recipeId },
      orderBy: { version: 'desc' },
      include: { lines: true, steps: true, portions: { include: { packaging: true } } },
    });
    if (!latest) throw notFound();
    if (latest.status === 'DRAFT' || latest.status === 'IN_REVIEW') {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Recept već ima otvoren nacrt ili verziju na pregledu.',
      );
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const v = await tx.recipeVersion.create({
        data: {
          recipeId,
          version: latest.version + 1,
          plannedServingCount: latest.plannedServingCount,
          yieldFactor: latest.yieldFactor,
          prepMinutes: latest.prepMinutes,
          equipment: latest.equipment,
          storageInstructions: latest.storageInstructions,
          reheatingInstructions: latest.reheatingInstructions,
          validatedShelfLifeHours: latest.validatedShelfLifeHours,
          productionNotes: latest.productionNotes,
          createdById: actorId,
          lines: {
            create: latest.lines.map((l) => ({
              sortOrder: l.sortOrder,
              ingredientId: l.ingredientId,
              subRecipeVersionId: l.subRecipeVersionId,
              quantity: l.quantity,
              unit: l.unit,
              edibleYield: l.edibleYield,
              stage: l.stage,
              isOptional: l.isOptional,
              notes: l.notes,
            })),
          },
          steps: {
            create: latest.steps.map((s) => ({
              sequence: s.sequence,
              instruction: s.instruction,
              durationMinutes: s.durationMinutes,
              temperatureC: s.temperatureC,
              qualityCheck: s.qualityCheck,
            })),
          },
        },
      });
      for (const p of latest.portions) {
        await tx.recipePortion.create({
          data: {
            recipeVersionId: v.id,
            tier: p.tier,
            multiplier: p.multiplier,
            finishedWeightGrams: p.finishedWeightGrams,
            packaging: {
              create: p.packaging.map((k) => ({
                packagingSkuId: k.packagingSkuId,
                quantity: k.quantity,
              })),
            },
          },
        });
      }
      await this.audit.record(
        {
          action: 'recipe.version.create',
          entityType: 'RecipeVersion',
          entityId: v.id,
          actorUserId: actorId,
          after: { recipeId, fromVersion: latest.version },
          request: req,
        },
        tx,
      );
      return v;
    });
    return this.getVersion(created.id);
  }

  async getVersion(id: string): Promise<RecipeVersionDto> {
    const v = await this.prisma.recipeVersion.findUnique({
      where: { id },
      include: {
        recipe: { include: { _count: { select: { versions: true } } } },
        lines: {
          orderBy: { sortOrder: 'asc' },
          include: {
            ingredient: {
              select: {
                name: true,
                sku: true,
                canonicalUnit: true,
                illustration: true,
                svgMarkup: true,
                defaultEdibleYield: true,
              },
            },
            subRecipeVersion: {
              select: {
                version: true,
                recipe: { select: { name: true, illustration: true, svgMarkup: true } },
              },
            },
          },
        },
        steps: { orderBy: { sequence: 'asc' } },
        portions: {
          orderBy: { tier: 'asc' },
          include: {
            packaging: { include: { packagingSku: { select: { code: true, name: true } } } },
          },
        },
        costSnapshots: {
          include: { portion: { select: { tier: true } } },
          orderBy: { createdAt: 'desc' },
        },
        allergenSnapshots: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!v) throw notFound();
    const allergen = v.allergenSnapshots[0];
    return {
      id: v.id,
      recipeId: v.recipeId,
      recipeName: v.recipe.name,
      recipeSlug: v.recipe.slug,
      recipeNameEn: v.recipe.nameEn,
      recipeDescription: v.recipe.description,
      recipeIllustration: v.recipe.illustration,
      recipeSvgMarkup: v.recipe.svgMarkup,
      canDiscard: v.status === 'DRAFT' && v.recipe._count.versions > 1,
      mealCategory: v.recipe.mealCategory,
      version: v.version,
      status: v.status,
      plannedServingCount: v.plannedServingCount,
      yieldFactor: v.yieldFactor.toString(),
      prepMinutes: v.prepMinutes,
      equipment: v.equipment,
      storageInstructions: v.storageInstructions,
      reheatingInstructions: v.reheatingInstructions,
      validatedShelfLifeHours: v.validatedShelfLifeHours,
      productionNotes: v.productionNotes,
      submittedAt: v.submittedAt?.toISOString() ?? null,
      approvedAt: v.approvedAt?.toISOString() ?? null,
      approvalNote: v.approvalNote,
      lines: v.lines.map((l) => ({
        id: l.id,
        sortOrder: l.sortOrder,
        ingredientId: l.ingredientId,
        ingredientName: l.ingredient?.name ?? null,
        ingredientSku: l.ingredient?.sku ?? null,
        canonicalUnit: l.ingredient?.canonicalUnit ?? null,
        subRecipeVersionId: l.subRecipeVersionId,
        subRecipeName: l.subRecipeVersion?.recipe.name ?? null,
        subRecipeVersion: l.subRecipeVersion?.version ?? null,
        illustration: l.ingredient?.illustration ?? l.subRecipeVersion?.recipe.illustration ?? null,
        svgMarkup: l.ingredient?.svgMarkup ?? l.subRecipeVersion?.recipe.svgMarkup ?? null,
        defaultEdibleYield: l.ingredient?.defaultEdibleYield.toString() ?? null,
        quantity: l.quantity.toString(),
        unit: l.unit,
        edibleYield: l.edibleYield?.toString() ?? null,
        stage: l.stage,
        isOptional: l.isOptional,
        notes: l.notes,
      })),
      steps: v.steps.map((s) => ({
        sequence: s.sequence,
        instruction: s.instruction,
        durationMinutes: s.durationMinutes,
        temperatureC: s.temperatureC,
        qualityCheck: s.qualityCheck,
      })),
      portions: v.portions.map((p) => ({
        id: p.id,
        tier: p.tier,
        multiplier: p.multiplier.toString(),
        finishedWeightGrams: p.finishedWeightGrams?.toString() ?? null,
        packaging: p.packaging.map((k) => ({
          packagingSkuId: k.packagingSkuId,
          code: k.packagingSku.code,
          name: k.packagingSku.name,
          quantity: k.quantity.toString(),
        })),
      })),
      costSnapshots: v.costSnapshots.map((c) => ({
        portionId: c.portionId,
        tier: c.portion.tier,
        asOf: c.asOf.toISOString(),
        foodCost: dec(c.foodCost).toDecimalPlaces(2).toFixed(2),
        packagingCost: dec(c.packagingCost).toDecimalPlaces(2).toFixed(2),
        materialCost: c.materialCost.toFixed(2),
      })),
      allergenSnapshot: allergen
        ? {
            contains: allergen.contains,
            mayContain: allergen.mayContain,
            crossContact: allergen.crossContact,
            createdAt: allergen.createdAt.toISOString(),
          }
        : null,
    };
  }

  private async requireStatus(id: string, status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED') {
    const v = await this.prisma.recipeVersion.findUnique({
      where: { id },
      include: { recipe: true },
    });
    if (!v) throw notFound();
    if (v.status !== status) {
      if (status === 'DRAFT') throw notEditable();
      throw new AppException('CONFLICT', HttpStatus.CONFLICT);
    }
    return v;
  }

  /** Replaces the whole draft content in one transaction (validated first). */
  async saveDraft(
    id: string,
    dto: SaveDraftDto,
    actorId: string,
    req: Request,
  ): Promise<RecipeVersionDto> {
    const version = await this.requireStatus(id, 'DRAFT');
    await this.validateDraft(version.recipeId, version.id, dto);

    await this.prisma.$transaction(async (tx) => {
      await tx.recipeIngredient.deleteMany({ where: { recipeVersionId: id } });
      await tx.recipeStep.deleteMany({ where: { recipeVersionId: id } });
      await tx.recipePortion.deleteMany({ where: { recipeVersionId: id } });
      await tx.recipeVersion.update({
        where: { id },
        data: {
          plannedServingCount: dto.plannedServingCount,
          yieldFactor: dto.yieldFactor,
          prepMinutes: dto.prepMinutes ?? null,
          equipment: dto.equipment?.trim() || null,
          storageInstructions: dto.storageInstructions?.trim() || null,
          reheatingInstructions: dto.reheatingInstructions?.trim() || null,
          validatedShelfLifeHours: dto.validatedShelfLifeHours ?? null,
          productionNotes: dto.productionNotes?.trim() || null,
        },
      });
      if (dto.lines.length) {
        await tx.recipeIngredient.createMany({
          data: dto.lines.map((l, index) => ({
            recipeVersionId: id,
            sortOrder: index,
            ingredientId: l.ingredientId ?? null,
            subRecipeVersionId: l.subRecipeVersionId ?? null,
            quantity: l.quantity,
            unit: l.unit,
            edibleYield: l.subRecipeVersionId ? null : (l.edibleYield ?? null),
            stage: l.stage?.trim() || null,
            isOptional: l.isOptional ?? false,
            notes: l.notes?.trim() || null,
          })),
        });
      }
      if (dto.steps.length) {
        await tx.recipeStep.createMany({
          data: dto.steps.map((s, index) => ({
            recipeVersionId: id,
            sequence: index + 1,
            instruction: s.instruction.trim(),
            durationMinutes: s.durationMinutes ?? null,
            temperatureC: s.temperatureC ?? null,
            qualityCheck: s.qualityCheck?.trim() || null,
          })),
        });
      }
      for (const p of dto.portions) {
        await tx.recipePortion.create({
          data: {
            recipeVersionId: id,
            tier: p.tier,
            multiplier: p.multiplier,
            finishedWeightGrams: p.finishedWeightGrams ?? null,
            packaging: {
              create: p.packaging.map((k) => ({
                packagingSkuId: k.packagingSkuId,
                quantity: k.quantity,
              })),
            },
          },
        });
      }
      await this.audit.record(
        {
          action: 'recipe.version.save',
          entityType: 'RecipeVersion',
          entityId: id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.getVersion(id);
  }

  private async validateDraft(recipeId: string, versionId: string, dto: SaveDraftDto) {
    const errors: Record<string, string[]> = {};
    const add = (field: string, message: string) => (errors[field] ??= []).push(message);

    if (dec(dto.yieldFactor).lte(0) || dec(dto.yieldFactor).gt(5))
      add('yieldFactor', 'Faktor prinosa mora biti između 0 i 5.');
    const tiers = dto.portions.map((p) => p.tier);
    if (new Set(tiers).size !== tiers.length)
      add('portions', 'Svaka veličina porcije može postojati samo jednom.');
    if (!tiers.includes('STANDARD')) add('portions', 'Standardna porcija je obavezna.');
    dto.portions.forEach((p, i) => {
      if (dec(p.multiplier).lte(0))
        add(`portions.${i}.multiplier`, 'Množilac mora biti veći od nule.');
      const skus = p.packaging.map((k) => k.packagingSkuId);
      if (new Set(skus).size !== skus.length)
        add(`portions.${i}.packaging`, 'Ista ambalaža je navedena dvaput.');
    });

    const ingredientIds = dto.lines.flatMap((l) => (l.ingredientId ? [l.ingredientId] : []));
    const subIds = dto.lines.flatMap((l) => (l.subRecipeVersionId ? [l.subRecipeVersionId] : []));
    const packagingIds = dto.portions.flatMap((p) => p.packaging.map((k) => k.packagingSkuId));
    const [ingredients, subs, packaging] = await Promise.all([
      this.prisma.ingredient.findMany({ where: { id: { in: ingredientIds } } }),
      this.prisma.recipeVersion.findMany({
        where: { id: { in: subIds } },
        include: { recipe: true },
      }),
      this.prisma.packagingSku.findMany({ where: { id: { in: packagingIds } } }),
    ]);
    const ingById = new Map(ingredients.map((i) => [i.id, i]));
    const subById = new Map(subs.map((s) => [s.id, s]));
    const packById = new Map(packaging.map((p) => [p.id, p]));

    for (const [index, line] of dto.lines.entries()) {
      const field = `lines.${index}`;
      if (!!line.ingredientId === !!line.subRecipeVersionId) {
        add(field, 'Stavka mora biti ili namirnica ili pod-recept.');
        continue;
      }
      if (dec(line.quantity).lte(0)) add(`${field}.quantity`, 'Količina mora biti veća od nule.');
      if (line.edibleYield && (dec(line.edibleYield).lte(0) || dec(line.edibleYield).gt(1))) {
        add(`${field}.edibleYield`, 'Iskorišćenje mora biti između 0 i 1.');
      }
      if (line.ingredientId) {
        const ing = ingById.get(line.ingredientId);
        if (!ing) add(field, 'Namirnica ne postoji.');
        else if (!ing.isActive) add(field, `${ing.name} nije aktivna.`);
        else {
          try {
            IngredientsService.assertConvertible(ing, line.unit, `${field}.unit`);
          } catch (error) {
            if (error instanceof AppException && error.fieldErrors) {
              for (const [k, v] of Object.entries(error.fieldErrors)) for (const m of v) add(k, m);
            } else throw error;
          }
        }
      } else if (line.subRecipeVersionId) {
        const sub = subById.get(line.subRecipeVersionId);
        if (!sub) add(field, 'Pod-recept ne postoji.');
        else if (sub.status !== 'APPROVED')
          add(field, `${sub.recipe.name}: koristi se samo odobrena verzija.`);
        else if (line.unit !== 'G' && line.unit !== 'KG')
          add(`${field}.unit`, 'Pod-recept se meri u gramima.');
        else {
          const reachable = await reachableRecipeIds(this.prisma, sub.id);
          if (reachable.has(recipeId)) {
            throw new AppException('RECIPE_CYCLE', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
              [field]: [`${sub.recipe.name} (posredno) koristi ovaj recept.`],
            });
          }
        }
      }
    }
    for (const id of packagingIds) {
      const p = packById.get(id);
      if (!p) add('portions', 'Ambalaža ne postoji.');
      else if (!p.isActive) add('portions', `${p.name} nije aktivna.`);
      else if (!p.foodContactApproved)
        add('portions', `${p.name} nije odobrena za kontakt sa hranom.`);
    }
    void versionId;
    if (Object.keys(errors).length) throw invalid(errors);
  }

  async submit(id: string, actorId: string, req: Request): Promise<RecipeVersionDto> {
    const v = await this.requireStatus(id, 'DRAFT');
    const lines = await this.prisma.recipeIngredient.count({ where: { recipeVersionId: id } });
    if (lines === 0) throw invalid({ lines: ['Recept mora imati bar jednu namirnicu.'] });
    await this.prisma.$transaction(async (tx) => {
      await tx.recipeVersion.update({
        where: { id },
        data: { status: 'IN_REVIEW', submittedAt: new Date(), submittedById: actorId },
      });
      await this.audit.record(
        {
          action: 'recipe.version.submit',
          entityType: 'RecipeVersion',
          entityId: id,
          actorUserId: actorId,
          after: { recipeId: v.recipeId, version: v.version },
          request: req,
        },
        tx,
      );
    });
    return this.getVersion(id);
  }

  async returnToDraft(
    id: string,
    reason: string,
    actorId: string,
    req: Request,
  ): Promise<RecipeVersionDto> {
    await this.requireStatus(id, 'IN_REVIEW');
    await this.prisma.$transaction(async (tx) => {
      await tx.recipeVersion.update({
        where: { id },
        data: { status: 'DRAFT', submittedAt: null, submittedById: null },
      });
      await this.audit.record(
        {
          action: 'recipe.version.return',
          entityType: 'RecipeVersion',
          entityId: id,
          actorUserId: actorId,
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.getVersion(id);
  }

  async approve(
    id: string,
    dto: ApproveVersionDto,
    actorId: string,
    req: Request,
  ): Promise<RecipeVersionDto> {
    const v = await this.prisma.recipeVersion.findUnique({
      where: { id },
      include: { _count: { select: { lines: true } } },
    });
    if (!v) throw notFound();
    const asOf = new Date();
    const analysis = await analyzeRecipeVersion(this.prisma, id, asOf);
    const problems = approvalProblems(v.status, v._count.lines, analysis, dto.checks);
    if (problems.length) {
      throw new AppException('APPROVAL_BLOCKED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        approval: problems,
      });
    }
    await this.prisma.$transaction(async (tx) => {
      const result = await approveVersion(tx, {
        versionId: id,
        actorId,
        note: dto.note?.trim() || null,
        asOf,
      });
      await this.audit.record(
        {
          action: 'recipe.version.approve',
          entityType: 'RecipeVersion',
          entityId: id,
          actorUserId: actorId,
          after: {
            checks: dto.checks,
            note: dto.note ?? null,
            materialCost: result.portions.map((p) => ({
              tier: p.tier,
              materialCost: p.materialCost,
            })),
            allergens: result.allergens,
          },
          request: req,
        },
        tx,
      );
    });
    return this.getVersion(id);
  }

  async retire(
    id: string,
    reason: string,
    actorId: string,
    req: Request,
  ): Promise<RecipeVersionDto> {
    await this.requireStatus(id, 'APPROVED');
    const usedBy = await this.prisma.recipeIngredient.count({
      where: {
        subRecipeVersionId: id,
        recipeVersion: { status: { in: ['DRAFT', 'IN_REVIEW', 'APPROVED'] } },
      },
    });
    if (usedBy > 0) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Verziju koriste drugi aktivni recepti kao pod-recept.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.recipeVersion.update({
        where: { id },
        data: { status: 'RETIRED', retiredAt: new Date() },
      });
      await this.audit.record(
        {
          action: 'recipe.version.retire',
          entityType: 'RecipeVersion',
          entityId: id,
          actorUserId: actorId,
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.getVersion(id);
  }

  async analysis(id: string, asOf?: string): Promise<RecipeAnalysisDto> {
    const exists = await this.prisma.recipeVersion.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw notFound();
    return analyzeRecipeVersion(this.prisma, id, asOf ? new Date(asOf) : new Date());
  }

  async subRecipeOptions(): Promise<SubRecipeOptionDto[]> {
    const rows = await this.prisma.recipeVersion.findMany({
      where: { status: 'APPROVED' },
      include: {
        recipe: { select: { name: true, mealCategory: true, illustration: true, svgMarkup: true } },
      },
      orderBy: { recipe: { name: 'asc' } },
    });
    return rows.map((r) => ({
      versionId: r.id,
      recipeId: r.recipeId,
      name: r.recipe.name,
      version: r.version,
      mealCategory: r.recipe.mealCategory,
      illustration: r.recipe.illustration,
      svgMarkup: r.recipe.svgMarkup,
    }));
  }
}
