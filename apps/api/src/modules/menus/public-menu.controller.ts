import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentPrincipal, HouseholdScoped, Public } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { addDays, daysBetween, isLocalDate, localDateOf } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { loadPlanDraft } from '../onboarding/plan-draft.js';
import {
  CustomerMenuDto,
  MealSlotDto,
  MenuDayDto,
  MenuRangeQueryDto,
  ProgramDto,
  PublicMenuDto,
  PublicMenuQueryDto,
} from './dto/menu.dto.js';
import { groupSlots } from './calc/slot-pool.js';
import { toMenuDays, toProfileSafety } from './menu-dto.mapper.js';
import { MenuViewService } from './menu-view.service.js';
import { kitchenForCustomer } from './safety-data.js';
import { toProgramDto } from './program-dto.js';

const range = (query: MenuRangeQueryDto) => {
  const from = query.from ?? localDateOf(new Date());
  const to = query.to ?? addDays(from, 13);
  if (
    !isLocalDate(from) ||
    !isLocalDate(to) ||
    daysBetween(from, to) < 0 ||
    daysBetween(from, to) > 31
  ) {
    throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
      to: ['Raspon je najviše 31 dan.'],
    });
  }
  return { from, to };
};

@ApiTags('menus')
@HouseholdScoped()
@Controller()
export class PublicMenuController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly menus: MenuViewService,
  ) {}

  private allergenLabels = async () =>
    new Map((await this.prisma.allergen.findMany()).map((a) => [a.code, a.label]));

  @Get('public/meal-slots')
  @Public()
  @ApiOperation({ operationId: 'listMealSlots' })
  @ApiOkResponse({ type: [MealSlotDto] })
  async mealSlots(): Promise<MealSlotDto[]> {
    const rows = await this.prisma.mealSlot.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return rows.map(({ id, code, label, mealCategory, sortOrder }) => ({
      id,
      code,
      label,
      mealCategory,
      sortOrder,
    }));
  }

  @Get('public/programs')
  @Public()
  @ApiOperation({ operationId: 'listPublicPrograms' })
  @ApiOkResponse({ type: [ProgramDto] })
  async programs(): Promise<ProgramDto[]> {
    const rows = await this.prisma.dietProgram.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toProgramDto);
  }

  @Get('public/menus')
  @Public()
  @ApiOperation({
    operationId: 'getPublicMenu',
    summary: 'Published menu of a city (no personal data)',
  })
  @ApiOkResponse({ type: PublicMenuDto })
  async publicMenu(@Query() query: PublicMenuQueryDto): Promise<PublicMenuDto> {
    const { from, to } = range(query);
    const city = await this.prisma.city.findUnique({ where: { slug: query.city } });
    if (!city || !city.isActive) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const kitchen = await this.prisma.kitchen.findFirst({
      where: { cityId: city.id, isActive: true },
      orderBy: { name: 'asc' },
    });
    if (!kitchen) return { cityName: city.name, from, to, days: [] };
    const view = await this.menus.publishedMenu(kitchen.id, from, to, null);
    const days = await this.withoutWithdrawn(
      toMenuDays(view, await this.allergenLabels()).map((d) => ({
        ...d,
        slots: groupSlots(d.slots),
      })),
    );
    return { cityName: city.name, from, to, days };
  }

  /**
   * Visitors see what is on offer: a meal whose recipe was taken out of use (no approved version
   * left) stays on an old published menu only for customers who already ordered it.
   */
  private withoutWithdrawn = async (days: MenuDayDto[]): Promise<MenuDayDto[]> => {
    const slugs = days.flatMap((d) =>
      d.slots.flatMap((s) => s.options.flatMap((o) => o.items.map((i) => i.recipeSlug))),
    );
    const current = await this.prisma.recipe.findMany({
      where: { slug: { in: [...new Set(slugs)] }, versions: { some: { status: 'APPROVED' } } },
      select: { slug: true },
    });
    const offered = new Set(current.map((r) => r.slug));
    return days
      .map((day) => ({
        ...day,
        slots: day.slots
          .map((slot) => ({
            ...slot,
            options: slot.options.filter((o) => o.items.every((i) => offered.has(i.recipeSlug))),
          }))
          .filter((slot) => slot.options.length > 0),
      }))
      .filter((day) => day.slots.length > 0);
  };

  @Get('me/menu')
  @ApiOperation({
    operationId: 'getMyMenu',
    summary: 'Published menu for my address, with per-meal eligibility for my profile',
  })
  @ApiOkResponse({ type: CustomerMenuDto })
  async myMenu(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Query() query: MenuRangeQueryDto,
  ): Promise<CustomerMenuDto> {
    const { from, to } = range(query);
    const draft = await loadPlanDraft(this.prisma, p.userId);
    const address = await this.prisma.customerAddress.findFirst({
      where: {
        userId: p.userId,
        deletedAt: null,
        serviceAreaId: { not: null },
        ...(draft.addressId ? { id: draft.addressId } : {}),
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    const empty = (message: string): CustomerMenuDto => ({
      available: false,
      message,
      from,
      to,
      deliveryMode: draft.deliveryMode,
      profileSafety: null,
      days: [],
    });
    if (!address?.serviceAreaId)
      return empty('Dodajte adresu u zoni dostave da biste videli meni.');
    const kitchen = await kitchenForCustomer(this.prisma, p.userId, address.serviceAreaId);
    if (!kitchen) return empty('Za vašu adresu trenutno nema aktivne kuhinje.');
    const mode = draft.deliveryMode
      ? await this.prisma.deliveryModeSetting.findUnique({
          where: {
            serviceAreaId_mode: { serviceAreaId: address.serviceAreaId, mode: draft.deliveryMode },
          },
        })
      : null;
    const context = await this.menus.customerContext(
      p.userId,
      draft.programId,
      mode?.isEnabled ? mode.minHoldingHours : null,
      draft.portionTier,
    );
    const view = await this.menus.publishedMenu(kitchen.id, from, to, context);
    const labels = await this.allergenLabels();
    const pkg = draft.packageTemplateId
      ? await this.prisma.packageSlot.findMany({
          where: { packageTemplateId: draft.packageTemplateId },
          select: { mealSlot: { select: { code: true } } },
        })
      : [];
    const packageSlots = pkg.length ? new Set(pkg.map((s) => s.mealSlot.code)) : null;
    return {
      available: true,
      message: view.days.length === 0 ? 'Meni za ovaj period još nije objavljen.' : null,
      from,
      to,
      deliveryMode: draft.deliveryMode,
      profileSafety: view.profileSafety ? toProfileSafety(view.profileSafety, labels) : null,
      days: toMenuDays(view, labels).map((d) => ({
        ...d,
        slots: groupSlots(d.slots, packageSlots),
      })),
    };
  }
}
