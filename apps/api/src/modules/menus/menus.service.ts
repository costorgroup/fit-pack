import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDays,
  fromDbDate,
  isLocalDate,
  localDateOf,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { holdingAllows } from './calc/eligibility.js';
import { datesOfDay, rotationDay } from './calc/rotation.js';
import type {
  AddMenuDayDto,
  AddMenuOptionDto,
  CopyMenuCycleDto,
  CreateMenuCycleDto,
  CreateProgramDto,
  KitchenDto,
  KitchenSafetyDto,
  MenuCheckItemDto,
  MenuCycleDetailDto,
  MenuCycleSummaryDto,
  MenuRecipeOptionDto,
  MenuOptionAdminDto,
  ProgramDto,
  PublishCheckDto,
  PublishMenuDto,
  SetAllergenControlDto,
  UpdateMenuCycleDto,
  UpdateMenuOptionDto,
  UpdateProgramDto,
  ValidateRecipeDto,
} from './dto/menu.dto.js';
import { combineSafety, optionDisplayName, toRotation } from './rotation-data.js';
import { loadRecipeSafety } from './safety-data.js';
import { PORTION_TIERS, type TPortionTier } from '../catalog/calc/calorie-levels.js';
import { mealPhotoPath } from '../catalog/photo.js';
import { toProgramDto } from './program-dto.js';

type TDb = Prisma.TransactionClient;
type TModeReq = { mode: string; minHoldingHours: number };

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const notEditable = () => new AppException('MENU_NOT_EDITABLE', HttpStatus.CONFLICT);

const compatibleModes = (holdingHours: number | null, modes: readonly TModeReq[]) => [
  ...new Set(
    modes.filter((m) => holdingAllows(holdingHours, m.minHoldingHours)).map((m) => m.mode),
  ),
];

/**
 * Admin side of menus: kitchen cross-contact matrix, per-kitchen recipe holding validations,
 * programs and menu cycles with publish checks (ADR 008, ADR 009).
 */
@Injectable()
export class MenusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Kitchens and safety ─────────────────────────────────────────────────────

  async kitchens(): Promise<KitchenDto[]> {
    const rows = await this.prisma.kitchen.findMany({
      include: { city: true },
      orderBy: [{ city: { name: 'asc' } }, { name: 'asc' }],
    });
    return rows.map((k) => ({
      id: k.id,
      name: k.name,
      cityId: k.cityId,
      cityName: k.city.name,
      isActive: k.isActive,
      safetyStatus: k.safetyStatus,
    }));
  }

  /** Enabled delivery modes in every service area this kitchen serves. */
  private modeRequirements = async (db: TDb, kitchenId: string) =>
    db.deliveryModeSetting.findMany({
      where: { serviceArea: { kitchens: { some: { kitchenId } } } },
      include: { serviceArea: true },
      orderBy: [{ serviceArea: { name: 'asc' } }, { mode: 'asc' }],
    });

  async kitchenSafety(kitchenId: string): Promise<KitchenSafetyDto> {
    const kitchen = (await this.kitchens()).find((k) => k.id === kitchenId);
    if (!kitchen) throw notFound();
    const [allergens, controls, versions, modes] = await Promise.all([
      this.prisma.allergen.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.kitchenAllergenCapability.findMany({ where: { kitchenId } }),
      this.prisma.recipeVersion.findMany({
        where: { status: 'APPROVED', recipe: { mealCategory: { not: 'COMPONENT' } } },
        include: {
          recipe: true,
          kitchenCapabilities: { where: { kitchenId, revokedAt: null } },
        },
        orderBy: { recipe: { name: 'asc' } },
      }),
      this.modeRequirements(this.prisma, kitchenId),
    ]);
    const enabled = modes.filter((m) => m.isEnabled);
    return {
      kitchen,
      controls: allergens.map((a) => {
        const c = controls.find((x) => x.allergenId === a.id);
        return {
          allergenCode: a.code,
          allergenLabel: a.label,
          control: c?.control ?? null,
          evidence: c?.evidence ?? null,
          reviewedAt: c?.reviewedAt.toISOString() ?? null,
        };
      }),
      recipes: versions.map((v) => {
        const cap = v.kitchenCapabilities[0];
        return {
          recipeVersionId: v.id,
          recipeName: v.recipe.name,
          version: v.version,
          mealCategory: v.recipe.mealCategory,
          validationId: cap?.id ?? null,
          validatedHoldingHours: cap?.validatedHoldingHours ?? null,
          evidence: cap?.evidence ?? null,
          validatedAt: cap?.validatedAt.toISOString() ?? null,
          compatibleModes: compatibleModes(cap?.validatedHoldingHours ?? null, enabled),
        };
      }),
      modes: modes.map((m) => ({
        serviceAreaName: m.serviceArea.name,
        mode: m.mode,
        isEnabled: m.isEnabled,
        minHoldingHours: m.minHoldingHours,
      })),
    };
  }

  async setAllergenControl(
    kitchenId: string,
    dto: SetAllergenControlDto,
    actorId: string,
    req: Request,
  ): Promise<KitchenSafetyDto> {
    const allergen = await this.prisma.allergen.findUnique({ where: { code: dto.allergenCode } });
    const kitchen = await this.prisma.kitchen.findUnique({ where: { id: kitchenId } });
    if (!allergen || !kitchen) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.kitchenAllergenCapability.findUnique({
        where: { kitchenId_allergenId: { kitchenId, allergenId: allergen.id } },
      });
      const data = {
        control: dto.control,
        evidence: dto.evidence.trim(),
        reviewedAt: new Date(),
        reviewedById: actorId,
      };
      await tx.kitchenAllergenCapability.upsert({
        where: { kitchenId_allergenId: { kitchenId, allergenId: allergen.id } },
        create: { kitchenId, allergenId: allergen.id, ...data },
        update: data,
      });
      await this.audit.record(
        {
          action: 'kitchen.allergen_control.set',
          entityType: 'Kitchen',
          entityId: kitchenId,
          actorUserId: actorId,
          before: before ? { allergen: dto.allergenCode, control: before.control } : null,
          after: { allergen: dto.allergenCode, control: dto.control, evidence: dto.evidence },
          request: req,
        },
        tx,
      );
    });
    return this.kitchenSafety(kitchenId);
  }

  async validateRecipe(
    kitchenId: string,
    dto: ValidateRecipeDto,
    actorId: string,
    req: Request,
  ): Promise<KitchenSafetyDto> {
    const version = await this.prisma.recipeVersion.findUnique({
      where: { id: dto.recipeVersionId },
    });
    if (!version || !(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } })))
      throw notFound();
    if (version.status !== 'APPROVED') {
      throw new AppException(
        'NO_APPROVED_RECIPE',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Rok čuvanja se potvrđuje samo za odobrenu verziju recepta.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.recipeKitchenCapability.updateMany({
        where: { kitchenId, recipeVersionId: version.id, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.recipeKitchenCapability.create({
        data: {
          kitchenId,
          recipeVersionId: version.id,
          validatedHoldingHours: dto.validatedHoldingHours,
          evidence: dto.evidence.trim(),
          validatedAt: now,
          validatedById: actorId,
        },
      });
      await this.audit.record(
        {
          action: 'kitchen.recipe_validation.set',
          entityType: 'Kitchen',
          entityId: kitchenId,
          actorUserId: actorId,
          after: {
            recipeVersionId: version.id,
            hours: dto.validatedHoldingHours,
            evidence: dto.evidence,
          },
          request: req,
        },
        tx,
      );
    });
    return this.kitchenSafety(kitchenId);
  }

  async revokeValidation(id: string, reason: string, actorId: string, req: Request) {
    const row = await this.prisma.recipeKitchenCapability.findUnique({ where: { id } });
    if (!row) throw notFound();
    if (!row.revokedAt) {
      await this.prisma.$transaction(async (tx) => {
        await tx.recipeKitchenCapability.update({ where: { id }, data: { revokedAt: new Date() } });
        await this.audit.record(
          {
            action: 'kitchen.recipe_validation.revoke',
            entityType: 'Kitchen',
            entityId: row.kitchenId,
            actorUserId: actorId,
            before: { recipeVersionId: row.recipeVersionId, hours: row.validatedHoldingHours },
            reason,
            request: req,
          },
          tx,
        );
      });
    }
    return this.kitchenSafety(row.kitchenId);
  }

  // ── Programs ────────────────────────────────────────────────────────────────

  async programs(): Promise<ProgramDto[]> {
    const rows = await this.prisma.dietProgram.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toProgramDto);
  }

  /** The planned protein, carbohydrate and fat shares of a program always add up to 100%. */
  private static checkMacros = (p: {
    proteinPercent: number;
    carbsPercent: number;
    fatPercent: number;
  }) => {
    if (p.proteinPercent + p.carbsPercent + p.fatPercent !== 100) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        proteinPercent: ['Proteini, ugljeni hidrati i masti zajedno moraju biti 100%.'],
      });
    }
  };

  async createProgram(dto: CreateProgramDto, actorId: string, req: Request) {
    const macros = {
      proteinPercent: dto.proteinPercent ?? 25,
      carbsPercent: dto.carbsPercent ?? 45,
      fatPercent: dto.fatPercent ?? 30,
    };
    MenusService.checkMacros(macros);
    try {
      const row = await this.prisma.dietProgram.create({
        data: { ...dto, ...macros, sortOrder: dto.sortOrder ?? 100 },
      });
      await this.audit.record({
        action: 'program.create',
        entityType: 'DietProgram',
        entityId: row.id,
        actorUserId: actorId,
        after: dto,
        request: req,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Program sa ovom šifrom postoji.');
      }
      throw error;
    }
    return this.programs();
  }

  async updateProgram(id: string, dto: UpdateProgramDto, actorId: string, req: Request) {
    const before = await this.prisma.dietProgram.findUnique({ where: { id } });
    if (!before) throw notFound();
    MenusService.checkMacros({
      proteinPercent: dto.proteinPercent ?? before.proteinPercent,
      carbsPercent: dto.carbsPercent ?? before.carbsPercent,
      fatPercent: dto.fatPercent ?? before.fatPercent,
    });
    await this.prisma.dietProgram.update({ where: { id }, data: dto });
    await this.audit.record({
      action: 'program.update',
      entityType: 'DietProgram',
      entityId: id,
      actorUserId: actorId,
      before,
      after: dto,
      request: req,
    });
    return this.programs();
  }

  // ── Menu rotations (ADR 025) ────────────────────────────────────────────────

  private static readonly optionInclude = {
    programs: true,
    items: {
      orderBy: { sortOrder: 'asc' },
      include: {
        recipeVersion: { include: { recipe: true, portions: { select: { tier: true } } } },
      },
    },
  } satisfies Prisma.MenuOptionInclude;

  async listCycles(): Promise<MenuCycleSummaryDto[]> {
    const rows = await this.prisma.menuCycle.findMany({
      include: { kitchen: true, days: { select: { _count: { select: { options: true } } } } },
      orderBy: [{ status: 'asc' }, { startDate: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
    return rows.map((c) =>
      this.summary(
        c,
        c.days.reduce((n, d) => n + d._count.options, 0),
      ),
    );
  }

  private summary = (
    c: {
      id: string;
      kitchenId: string;
      kitchen: { name: string };
      name: string;
      lengthDays: number;
      startDate: Date | null;
      endDate: Date | null;
      status: string;
      publishedAt: Date | null;
    },
    optionCount: number,
  ): MenuCycleSummaryDto => {
    const rotation = toRotation(c);
    return {
      id: c.id,
      kitchenId: c.kitchenId,
      kitchenName: c.kitchen.name,
      name: c.name,
      lengthDays: c.lengthDays,
      startDate: c.startDate ? fromDbDate(c.startDate) : null,
      endDate: c.endDate ? fromDbDate(c.endDate) : null,
      status: c.status,
      optionCount,
      publishedAt: c.publishedAt?.toISOString() ?? null,
      todayDayIndex:
        rotation && c.status === 'PUBLISHED'
          ? rotationDay(rotation, localDateOf(new Date()))
          : null,
    };
  };

  private async audited(
    tx: TDb,
    action: string,
    cycleId: string,
    actorId: string,
    req: Request,
    after?: unknown,
  ) {
    await this.audit.record(
      {
        action,
        entityType: 'MenuCycle',
        entityId: cycleId,
        actorUserId: actorId,
        after,
        request: req,
      },
      tx,
    );
  }

  async createCycle(dto: CreateMenuCycleDto, actorId: string, req: Request) {
    const kitchen = await this.prisma.kitchen.findUnique({ where: { id: dto.kitchenId } });
    if (!kitchen) throw notFound();
    const length = dto.lengthDays ?? 1;
    const cycle = await this.prisma.$transaction(async (tx) => {
      const created = await tx.menuCycle.create({
        data: {
          kitchenId: kitchen.id,
          name: dto.name.trim(),
          lengthDays: length,
          createdById: actorId,
        },
      });
      await tx.menuDay.createMany({
        data: Array.from({ length }, (_, i) => ({
          menuCycleId: created.id,
          kitchenId: kitchen.id,
          dayIndex: i + 1,
        })),
      });
      await this.audited(tx, 'menu.create', created.id, actorId, req, dto);
      return created;
    });
    return this.getCycle(cycle.id);
  }

  async updateCycle(id: string, dto: UpdateMenuCycleDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      await this.draftCycle(tx, id);
      await tx.menuCycle.update({ where: { id }, data: { name: dto.name.trim() } });
      await this.audited(tx, 'menu.rename', id, actorId, req, dto);
    });
    return this.getCycle(id);
  }

  /** Deletes a draft (published menus are history and are archived instead). */
  async deleteCycle(id: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const cycle = await this.draftCycle(tx, id);
      await tx.menuCycle.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'menu.delete',
          entityType: 'MenuCycle',
          entityId: id,
          actorUserId: actorId,
          before: { name: cycle.name, lengthDays: cycle.lengthDays },
          request: req,
        },
        tx,
      );
    });
  }

  /**
   * New draft with the same days and meals, to change a published menu. Recipes move to their
   * currently approved version; a recipe with no approved version is left out and reported.
   */
  async copyCycle(id: string, dto: CopyMenuCycleDto, actorId: string, req: Request) {
    const source = await this.prisma.menuCycle.findUnique({
      where: { id },
      include: {
        days: {
          orderBy: { dayIndex: 'asc' },
          include: {
            options: { include: { programs: true, items: { include: { recipeVersion: true } } } },
          },
        },
      },
    });
    if (!source) throw notFound();
    const recipeIds = [
      ...new Set(
        source.days.flatMap((d) =>
          d.options.flatMap((o) => o.items.map((i) => i.recipeVersion.recipeId)),
        ),
      ),
    ];
    const approved = new Map(
      (
        await this.prisma.recipeVersion.findMany({
          where: { recipeId: { in: recipeIds }, status: 'APPROVED' },
          select: { id: true, recipeId: true },
        })
      ).map((v) => [v.recipeId, v.id]),
    );
    const copy = await this.prisma.$transaction(async (tx) => {
      const created = await tx.menuCycle.create({
        data: {
          kitchenId: source.kitchenId,
          name: dto.name?.trim() || `${source.name} (izmena)`,
          lengthDays: source.lengthDays,
          createdById: actorId,
        },
      });
      for (const day of source.days) {
        const newDay = await tx.menuDay.create({
          data: {
            menuCycleId: created.id,
            kitchenId: source.kitchenId,
            dayIndex: day.dayIndex,
            isAvailable: day.isAvailable,
            note: day.note,
          },
        });
        for (const o of day.options) {
          const items = o.items
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .flatMap((i) => approved.get(i.recipeVersion.recipeId) ?? []);
          if (items.length === 0) continue;
          await tx.menuOption.create({
            data: {
              menuDayId: newDay.id,
              mealSlotId: o.mealSlotId,
              name: o.name,
              portionTiers: o.portionTiers,
              priceSupplement: o.priceSupplement,
              defaultPriority: o.defaultPriority,
              capacityLimit: o.capacityLimit,
              items: {
                create: [...new Set(items)].map((recipeVersionId, sortOrder) => ({
                  recipeVersionId,
                  sortOrder,
                })),
              },
              programs: { create: o.programs.map((p) => ({ programId: p.programId })) },
            },
          });
        }
      }
      await this.audited(tx, 'menu.copy', created.id, actorId, req, { fromId: id });
      return created;
    });
    return this.getCycle(copy.id);
  }

  /** Appends a day to the rotation, optionally with the meals of another day. */
  async addDay(cycleId: string, dto: AddMenuDayDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const cycle = await this.draftCycle(tx, cycleId);
      if (cycle.lengthDays >= 60) {
        throw new AppException(
          'VALIDATION_FAILED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Meni može imati najviše 60 dana.',
        );
      }
      const day = await tx.menuDay.create({
        data: { menuCycleId: cycle.id, kitchenId: cycle.kitchenId, dayIndex: cycle.lengthDays + 1 },
      });
      await tx.menuCycle.update({
        where: { id: cycle.id },
        data: { lengthDays: cycle.lengthDays + 1 },
      });
      if (dto.copyFromDayId) {
        const from = await tx.menuDay.findFirst({
          where: { id: dto.copyFromDayId, menuCycleId: cycle.id },
          include: { options: { include: { programs: true, items: true } } },
        });
        if (!from) throw notFound();
        for (const o of from.options) {
          await tx.menuOption.create({
            data: {
              menuDayId: day.id,
              mealSlotId: o.mealSlotId,
              name: o.name,
              portionTiers: o.portionTiers,
              priceSupplement: o.priceSupplement,
              defaultPriority: o.defaultPriority,
              capacityLimit: o.capacityLimit,
              items: {
                create: o.items.map((i) => ({
                  recipeVersionId: i.recipeVersionId,
                  sortOrder: i.sortOrder,
                })),
              },
              programs: { create: o.programs.map((p) => ({ programId: p.programId })) },
            },
          });
        }
      }
      await this.audited(tx, 'menu.day.add', cycle.id, actorId, req, {
        dayIndex: day.dayIndex,
        copyFromDayId: dto.copyFromDayId ?? null,
      });
    });
    return this.getCycle(cycleId);
  }

  /** Removes a day; later days move up so the rotation stays 1 … N without gaps. */
  async removeDay(dayId: string, actorId: string, req: Request) {
    const day = await this.prisma.menuDay.findUnique({ where: { id: dayId } });
    if (!day) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      const cycle = await this.draftCycle(tx, day.menuCycleId);
      if (cycle.lengthDays <= 1) {
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Meni mora imati bar jedan dan.');
      }
      await tx.menuDay.delete({ where: { id: dayId } });
      const later = await tx.menuDay.findMany({
        where: { menuCycleId: cycle.id, dayIndex: { gt: day.dayIndex } },
        orderBy: { dayIndex: 'asc' },
      });
      for (const d of later)
        await tx.menuDay.update({ where: { id: d.id }, data: { dayIndex: d.dayIndex - 1 } });
      await tx.menuCycle.update({
        where: { id: cycle.id },
        data: { lengthDays: cycle.lengthDays - 1 },
      });
      await this.audited(tx, 'menu.day.remove', cycle.id, actorId, req, { dayIndex: day.dayIndex });
    });
    return this.getCycle(day.menuCycleId);
  }

  private optionDto(
    o: Prisma.MenuOptionGetPayload<{ include: typeof MenusService.optionInclude }>,
    safety: Map<
      string,
      Awaited<ReturnType<typeof loadRecipeSafety>> extends Map<string, infer V> ? V : never
    >,
    modes: readonly TModeReq[],
  ): MenuOptionAdminDto {
    const info = combineSafety(o.items.map((i) => safety.get(i.recipeVersionId)));
    return {
      id: o.id,
      mealSlotId: o.mealSlotId,
      name: o.name,
      displayName: optionDisplayName(o),
      items: o.items.map((i) => ({
        recipeVersionId: i.recipeVersionId,
        recipeId: i.recipeVersion.recipeId,
        recipeName: i.recipeVersion.recipe.name,
        recipeVersion: i.recipeVersion.version,
        versionStatus: i.recipeVersion.status,
        mealCategory: i.recipeVersion.recipe.mealCategory,
        illustration: i.recipeVersion.recipe.illustration,
        svgMarkup: i.recipeVersion.recipe.svgMarkup,
        photoPath: mealPhotoPath(i.recipeVersion.recipe),
        tiers: i.recipeVersion.portions.map((p) => p.tier),
      })),
      portionTiers: o.portionTiers,
      priceSupplement: o.priceSupplement.toFixed(2),
      defaultPriority: o.defaultPriority,
      capacityLimit: o.capacityLimit,
      programIds: o.programs.map((p) => p.programId),
      allergens: info.allergens,
      holdingHours: info.holdingHours,
      compatibleModes: compatibleModes(info.holdingHours, modes),
    };
  }

  async getCycle(id: string): Promise<MenuCycleDetailDto> {
    const cycle = await this.prisma.menuCycle.findUnique({
      where: { id },
      include: {
        kitchen: true,
        days: {
          orderBy: { dayIndex: 'asc' },
          include: {
            options: {
              orderBy: [{ defaultPriority: 'asc' }, { id: 'asc' }],
              include: MenusService.optionInclude,
            },
          },
        },
      },
    });
    if (!cycle) throw notFound();
    const versionIds = cycle.days.flatMap((d) =>
      d.options.flatMap((o) => o.items.map((i) => i.recipeVersionId)),
    );
    const [safety, modes] = await Promise.all([
      loadRecipeSafety(this.prisma, versionIds, cycle.kitchenId),
      this.modeRequirements(this.prisma, cycle.kitchenId),
    ]);
    const enabled = modes.filter((m) => m.isEnabled);
    const rotation = toRotation(cycle);
    const today = localDateOf(new Date());
    const optionCount = cycle.days.reduce((n, d) => n + d.options.length, 0);
    return {
      ...this.summary(cycle, optionCount),
      days: cycle.days.map((d) => ({
        id: d.id,
        dayIndex: d.dayIndex,
        isAvailable: d.isAvailable,
        note: d.note,
        upcomingDates:
          rotation && cycle.status === 'PUBLISHED'
            ? datesOfDay(
                rotation,
                d.dayIndex,
                today > rotation.startDate ? today : rotation.startDate,
                addDays(today, 70),
              ).slice(0, 3)
            : [],
        options: d.options.map((o) => this.optionDto(o, safety, enabled)),
      })),
      check: await this.publishCheck(id),
    };
  }

  private draftCycle = async (db: TDb, cycleId: string) => {
    const cycle = await db.menuCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw notFound();
    if (cycle.status !== 'DRAFT') throw notEditable();
    return cycle;
  };

  async recipeOptions(kitchenId: string): Promise<MenuRecipeOptionDto[]> {
    const versions = await this.prisma.recipeVersion.findMany({
      where: { status: 'APPROVED', recipe: { mealCategory: { not: 'COMPONENT' } } },
      include: { recipe: true, portions: { select: { tier: true } } },
      orderBy: { recipe: { name: 'asc' } },
    });
    const safety = await loadRecipeSafety(
      this.prisma,
      versions.map((v) => v.id),
      kitchenId,
    );
    return versions.map((v) => ({
      recipeVersionId: v.id,
      recipeId: v.recipeId,
      recipeName: v.recipe.name,
      version: v.version,
      mealCategory: v.recipe.mealCategory,
      illustration: v.recipe.illustration,
      svgMarkup: v.recipe.svgMarkup,
      photoPath: mealPhotoPath(v.recipe),
      tiers: v.portions.map((p) => p.tier),
      holdingHours: safety.get(v.id)?.holdingHours ?? null,
      allergens: safety.get(v.id)?.allergens ?? null,
    }));
  }

  /** Approved, servable versions in the given order; their common portion tiers. */
  private async menuRecipes(tx: TDb, ids: readonly string[]) {
    const unique = [...new Set(ids)];
    if (unique.length !== ids.length) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        recipeVersionIds: ['Isti recept je dva puta u istom obroku.'],
      });
    }
    const versions = await tx.recipeVersion.findMany({
      where: { id: { in: unique } },
      include: { portions: { select: { tier: true } }, recipe: true },
    });
    if (
      versions.length !== unique.length ||
      versions.some((v) => v.status !== 'APPROVED' || v.recipe.mealCategory === 'COMPONENT')
    ) {
      throw new AppException('NO_APPROVED_RECIPE', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const tiers = PORTION_TIERS.filter((t) =>
      versions.every((v) => v.portions.some((p) => p.tier === t)),
    );
    return { tiers, names: versions.map((v) => v.recipe.name) };
  }

  private static checkTiers(
    requested: readonly string[] | undefined,
    allowed: readonly TPortionTier[],
  ) {
    const tiers = requested ? [...new Set(requested)] : [...allowed];
    if (tiers.length === 0 || tiers.some((t) => !allowed.includes(t as TPortionTier))) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        portionTiers: ['Svaki recept u obroku mora imati izabranu veličinu porcije.'],
      });
    }
    return tiers as TPortionTier[];
  }

  /** New option (an alternative) in a slot of a rotation day; one or more recipes. */
  async addOption(cycleId: string, dto: AddMenuOptionDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const cycle = await this.draftCycle(tx, cycleId);
      const day = await tx.menuDay.findFirst({
        where: { id: dto.menuDayId, menuCycleId: cycle.id },
      });
      const slot = await tx.mealSlot.findUnique({ where: { id: dto.mealSlotId } });
      const programIds = [...new Set(dto.programIds ?? [])];
      const programs = await tx.dietProgram.count({ where: { id: { in: programIds } } });
      if (!day || !slot || programs !== programIds.length) throw notFound();
      const recipes = await this.menuRecipes(tx, dto.recipeVersionIds);
      const tiers = MenusService.checkTiers(dto.portionTiers, recipes.tiers);
      const last = await tx.menuOption.findFirst({
        where: { menuDayId: day.id, mealSlotId: slot.id },
        orderBy: { defaultPriority: 'desc' },
      });
      await tx.menuOption.create({
        data: {
          menuDayId: day.id,
          mealSlotId: slot.id,
          name: dto.name?.trim() || null,
          portionTiers: tiers,
          priceSupplement: dto.priceSupplement ?? '0',
          defaultPriority:
            dto.defaultPriority ?? (last ? Math.min(1000, last.defaultPriority + 10) : 10),
          items: {
            create: dto.recipeVersionIds.map((recipeVersionId, sortOrder) => ({
              recipeVersionId,
              sortOrder,
            })),
          },
          programs: { create: programIds.map((programId) => ({ programId })) },
        },
      });
      await this.audited(tx, 'menu.option.add', cycle.id, actorId, req, {
        ...dto,
        dayIndex: day.dayIndex,
        recipes: recipes.names,
      });
    });
    return this.getCycle(cycleId);
  }

  /** Edits an option: recipes (combine or remove), day/slot (drag), tiers, tags, priority. */
  async updateOption(optionId: string, dto: UpdateMenuOptionDto, actorId: string, req: Request) {
    const option = await this.prisma.menuOption.findUnique({
      where: { id: optionId },
      include: { menuDay: true, items: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!option) throw notFound();
    const cycleId = option.menuDay.menuCycleId;
    await this.prisma.$transaction(async (tx) => {
      await this.draftCycle(tx, cycleId);
      if (dto.menuDayId) {
        const target = await tx.menuDay.findFirst({
          where: { id: dto.menuDayId, menuCycleId: cycleId },
        });
        if (!target) throw notFound();
      }
      if (dto.mealSlotId && !(await tx.mealSlot.findUnique({ where: { id: dto.mealSlotId } })))
        throw notFound();
      const ids = dto.recipeVersionIds ?? option.items.map((i) => i.recipeVersionId);
      const recipes = await this.menuRecipes(tx, ids);
      // New recipes may lack a tier the option had: keep what every recipe still has.
      const tiers = dto.portionTiers
        ? MenusService.checkTiers(dto.portionTiers, recipes.tiers)
        : option.portionTiers.filter((t) => recipes.tiers.includes(t)).length > 0
          ? option.portionTiers.filter((t) => recipes.tiers.includes(t))
          : recipes.tiers;
      if (tiers.length === 0) MenusService.checkTiers([], recipes.tiers);
      await tx.menuOption.update({
        where: { id: optionId },
        data: {
          menuDayId: dto.menuDayId,
          mealSlotId: dto.mealSlotId,
          name: dto.name === undefined ? undefined : dto.name?.trim() || null,
          portionTiers: tiers,
          priceSupplement: dto.priceSupplement,
          defaultPriority: dto.defaultPriority,
          capacityLimit: dto.capacityLimit === undefined ? undefined : dto.capacityLimit,
        },
      });
      if (dto.recipeVersionIds) {
        await tx.menuOptionItem.deleteMany({ where: { menuOptionId: optionId } });
        await tx.menuOptionItem.createMany({
          data: dto.recipeVersionIds.map((recipeVersionId, sortOrder) => ({
            menuOptionId: optionId,
            recipeVersionId,
            sortOrder,
          })),
        });
      }
      if (dto.programIds) {
        const programIds = [...new Set(dto.programIds)];
        if (
          (await tx.dietProgram.count({ where: { id: { in: programIds } } })) !== programIds.length
        )
          throw notFound();
        await tx.menuOptionProgram.deleteMany({ where: { menuOptionId: optionId } });
        await tx.menuOptionProgram.createMany({
          data: programIds.map((programId) => ({ menuOptionId: optionId, programId })),
        });
      }
      await this.audited(tx, 'menu.option.update', cycleId, actorId, req, { optionId, ...dto });
    });
    return this.getCycle(cycleId);
  }

  async removeOption(optionId: string, actorId: string, req: Request) {
    const option = await this.prisma.menuOption.findUnique({
      where: { id: optionId },
      include: { menuDay: true, items: true },
    });
    if (!option) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      await this.draftCycle(tx, option.menuDay.menuCycleId);
      await tx.menuOption.delete({ where: { id: optionId } });
      await this.audit.record(
        {
          action: 'menu.option.remove',
          entityType: 'MenuCycle',
          entityId: option.menuDay.menuCycleId,
          actorUserId: actorId,
          before: { optionId, recipeVersionIds: option.items.map((i) => i.recipeVersionId) },
          request: req,
        },
        tx,
      );
    });
    return this.getCycle(option.menuDay.menuCycleId);
  }

  async setDayAvailability(dayId: string, isAvailable: boolean, actorId: string, req: Request) {
    const day = await this.prisma.menuDay.findUnique({ where: { id: dayId } });
    if (!day) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      await this.draftCycle(tx, day.menuCycleId);
      await tx.menuDay.update({ where: { id: dayId }, data: { isAvailable } });
      await this.audited(tx, 'menu.day.availability', day.menuCycleId, actorId, req, {
        dayIndex: day.dayIndex,
        isAvailable,
      });
    });
    return this.getCycle(day.menuCycleId);
  }

  /**
   * Errors block publication: recipes no longer approved, missing allergen snapshots, meals
   * without a validated holding time in this kitchen, an empty menu, a start in the past or a
   * later published menu that would be fully replaced. Warnings: slots used by active packages
   * with fewer than two options on a day, and the previous menu that this one will end.
   */
  async publishCheck(
    cycleId: string,
    db: TDb = this.prisma,
    plan?: { startDate: TLocalDate; endDate: TLocalDate | null },
  ): Promise<PublishCheckDto> {
    const cycle = await db.menuCycle.findUnique({
      where: { id: cycleId },
      include: {
        days: {
          orderBy: { dayIndex: 'asc' },
          include: {
            options: {
              include: { items: { include: { recipeVersion: { include: { recipe: true } } } } },
            },
          },
        },
      },
    });
    if (!cycle) throw notFound();
    const errors: MenuCheckItemDto[] = [];
    const warnings: MenuCheckItemDto[] = [];
    // Sequential: `db` may be the publish transaction (one connection).
    const slots = await db.mealSlot.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    const packageSlots = await db.packageSlot.findMany({
      where: { packageTemplate: { status: 'ACTIVE' } },
      select: { mealSlotId: true },
    });
    const versionIds = cycle.days.flatMap((d) =>
      d.options.flatMap((o) => o.items.map((i) => i.recipeVersionId)),
    );
    const safety = await loadRecipeSafety(db, versionIds, cycle.kitchenId);

    if (cycle.status !== 'DRAFT') errors.push({ code: 'NOT_DRAFT', message: 'Meni nije nacrt.' });
    if (versionIds.length === 0)
      errors.push({ code: 'EMPTY', message: 'Meni nema nijedan obrok.' });
    if (plan) {
      const today = localDateOf(new Date());
      if (plan.startDate < today)
        errors.push({ code: 'IN_PAST', message: 'Početak menija ne može biti u prošlosti.' });
      if (plan.endDate && plan.endDate < plan.startDate)
        errors.push({ code: 'END_BEFORE_START', message: 'Kraj mora biti posle početka.' });
      const later = await db.menuCycle.findFirst({
        where: {
          id: { not: cycle.id },
          kitchenId: cycle.kitchenId,
          status: 'PUBLISHED',
          startDate: { gte: toDbDate(plan.startDate) },
        },
      });
      if (later) {
        errors.push({
          code: 'LATER_MENU',
          message: `Meni „${later.name}” počinje ${fromDbDate(later.startDate!)} ili kasnije. Arhivirajte ga ili izaberite kasniji početak.`,
        });
      }
      const previous = await db.menuCycle.findFirst({
        where: {
          id: { not: cycle.id },
          kitchenId: cycle.kitchenId,
          status: 'PUBLISHED',
          startDate: { lt: toDbDate(plan.startDate) },
          OR: [{ endDate: null }, { endDate: { gte: toDbDate(plan.startDate) } }],
        },
      });
      if (previous) {
        warnings.push({
          code: 'ENDS_PREVIOUS',
          message: `Meni „${previous.name}” važiće do ${addDays(plan.startDate, -1)}; od ${plan.startDate} važi ovaj meni.`,
        });
      }
    }

    const used = new Set(packageSlots.map((s) => s.mealSlotId));
    for (const day of cycle.days) {
      for (const o of day.options) {
        for (const item of o.items) {
          const name = item.recipeVersion.recipe.name;
          if (item.recipeVersion.status !== 'APPROVED') {
            errors.push({
              code: 'RECIPE_NOT_APPROVED',
              message: `${name}: verzija ${item.recipeVersion.version} više nije odobrena — zamenite je.`,
              dayIndex: day.dayIndex,
            });
          }
          const info = safety.get(item.recipeVersionId);
          if (!info?.allergens) {
            errors.push({
              code: 'ALLERGENS_MISSING',
              message: `${name}: nema snimak alergena.`,
              dayIndex: day.dayIndex,
            });
          }
          if (info?.holdingHours === null) {
            errors.push({
              code: 'HOLDING_NOT_VALIDATED',
              message: `${name}: rok čuvanja nije potvrđen za ovu kuhinju (Bezbednost kuhinje).`,
              dayIndex: day.dayIndex,
            });
          }
        }
      }
      if (!day.isAvailable) continue;
      for (const slot of slots.filter((s) => used.has(s.id))) {
        const count = day.options.filter((o) => o.mealSlotId === slot.id).length;
        if (count < 2) {
          warnings.push({
            code: count === 0 ? 'SLOT_EMPTY' : 'SLOT_SINGLE_OPTION',
            message:
              count === 0
                ? `Dan ${day.dayIndex} · ${slot.label}: nema nijednog obroka.`
                : `Dan ${day.dayIndex} · ${slot.label}: samo jedna opcija (preporuka: bar dve).`,
            dayIndex: day.dayIndex,
            slot: slot.code,
          });
        }
      }
    }
    // Same message for many days → keep the first occurrence per (code, message).
    const dedupe = (items: MenuCheckItemDto[]) => [
      ...new Map(items.map((i) => [`${i.code}|${i.message}`, i])).values(),
    ];
    return { canPublish: errors.length === 0, errors: dedupe(errors), warnings };
  }

  /**
   * Publishes a rotation from `startDate` (repeating until `endDate` or a successor). A menu
   * that was running ends the day before. Unlocked days from the start onward lose meals of
   * the old menu: defaults are chosen again from the new menu; customers' own choices are
   * flagged so they pick again (never swapped silently). Locked days keep their meals.
   */
  async publish(cycleId: string, dto: PublishMenuDto, actorId: string, req: Request) {
    if (!isLocalDate(dto.startDate) || (dto.endDate && !isLocalDate(dto.endDate))) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        startDate: ['Neispravan datum.'],
      });
    }
    const plan = { startDate: dto.startDate, endDate: dto.endDate ?? null };
    await this.prisma.$transaction(async (tx) => {
      const cycle = await this.draftCycle(tx, cycleId);
      // Serialise publications per kitchen so two menus cannot both pass the checks.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'menu:' + cycle.kitchenId}))`;
      const check = await this.publishCheck(cycleId, tx, plan);
      if (!check.canPublish) {
        throw new AppException(
          'PUBLISH_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          check.errors.map((e) => e.message).join(' '),
        );
      }
      const previous = await tx.menuCycle.findMany({
        where: {
          id: { not: cycle.id },
          kitchenId: cycle.kitchenId,
          status: 'PUBLISHED',
          startDate: { lt: toDbDate(plan.startDate) },
          OR: [{ endDate: null }, { endDate: { gte: toDbDate(plan.startDate) } }],
        },
      });
      for (const p of previous) {
        await tx.menuCycle.update({
          where: { id: p.id },
          data: { endDate: toDbDate(addDays(plan.startDate, -1)) },
        });
      }
      await tx.menuCycle.update({
        where: { id: cycleId },
        data: {
          status: 'PUBLISHED',
          startDate: toDbDate(plan.startDate),
          endDate: plan.endDate ? toDbDate(plan.endDate) : null,
          publishedAt: new Date(),
          publishedById: actorId,
        },
      });
      const replaced = await this.releaseReplacedMeals(tx, cycle.kitchenId, cycleId, plan);
      await this.audited(tx, 'menu.publish', cycleId, actorId, req, {
        ...plan,
        endedMenus: previous.map((p) => p.id),
        warnings: check.warnings.length,
        ...replaced,
      });
    });
    return this.getCycle(cycleId);
  }

  /** Meals of another menu on still-open days in the new menu's dates (see `publish`). */
  private async releaseReplacedMeals(
    tx: TDb,
    kitchenId: string,
    cycleId: string,
    plan: { startDate: TLocalDate; endDate: TLocalDate | null },
  ) {
    const where: Prisma.MealSelectionWhereInput = {
      consumptionDay: {
        kitchenId,
        status: 'SCHEDULED',
        localDate: {
          gte: toDbDate(plan.startDate),
          ...(plan.endDate ? { lte: toDbDate(plan.endDate) } : {}),
        },
      },
      menuOptionId: { not: null },
      menuOption: { menuDay: { menuCycleId: { not: cycleId } } },
    };
    // Extra recipe rows of combined meals go; the slot row (component 0) is reset.
    await tx.mealSelection.deleteMany({ where: { ...where, component: { gt: 0 } } });
    const defaults = await tx.mealSelection.updateMany({
      where: { ...where, component: 0, source: 'DEFAULT' },
      data: {
        status: 'PENDING_MENU',
        menuOptionId: null,
        recipeVersionId: null,
        reason: 'Meni je promenjen — biramo obrok iz novog menija.',
        version: { increment: 1 },
      },
    });
    const chosen = await tx.mealSelection.updateMany({
      where: { ...where, component: 0, source: { not: 'DEFAULT' } },
      data: {
        status: 'ACTION_REQUIRED',
        menuOptionId: null,
        recipeVersionId: null,
        reason: `Meni od ${plan.startDate} je promenjen — izaberite obrok ponovo.`,
        version: { increment: 1 },
      },
    });
    return { reDefaulted: defaults.count, askedToChoose: chosen.count };
  }

  async archive(cycleId: string, reason: string, actorId: string, req: Request) {
    const cycle = await this.prisma.menuCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw notFound();
    if (cycle.status === 'ARCHIVED') return this.getCycle(cycleId);
    await this.prisma.$transaction(async (tx) => {
      await tx.menuCycle.update({
        where: { id: cycleId },
        data: { status: 'ARCHIVED', archivedAt: new Date() },
      });
      await this.audit.record(
        {
          action: 'menu.archive',
          entityType: 'MenuCycle',
          entityId: cycleId,
          actorUserId: actorId,
          before: { status: cycle.status },
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.getCycle(cycleId);
  }
}
