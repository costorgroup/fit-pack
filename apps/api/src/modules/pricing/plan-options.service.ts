import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { kitchenForCustomer } from '../menus/safety-data.js';
import type { PlanOptionsDto, PublicPlansDto } from './dto/pricing.dto.js';
import { isOfferedCombo, MODE_LABELS, MODE_ORDER, windowLabel } from './labels.js';
import { effectivePriceBook } from './price-books.service.js';
import { packageInclude, toDurationDto, toPackageDto } from './pricing-admin.service.js';
import { pricesByGroup } from './calc/price-group.js';
import { mealDays } from './calc/duration.js';
import { toProgramDto } from '../menus/program-dto.js';

/**
 * What a customer can choose at their address: active packages with published prices,
 * enabled delivery modes with their periods and two-hour windows, durations and programs.
 * Prices here only enable choices; the amount to pay always comes from the quote endpoint.
 */
@Injectable()
export class PlanOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  private programs = async () =>
    (
      await this.prisma.dietProgram.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      })
    ).map(toProgramDto);

  async forUser(userId: string, addressId: string | null): Promise<PlanOptionsDto> {
    const empty = (message: string): PlanOptionsDto => ({
      available: false,
      message,
      cityName: null,
      priceBookName: null,
      programs: [],
      packages: [],
      durations: [],
      modes: [],
      periods: [],
      prices: [],
    });
    const address = await this.prisma.customerAddress.findFirst({
      where: {
        userId,
        deletedAt: null,
        ...(addressId ? { id: addressId } : {}),
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      include: { city: true },
    });
    if (addressId && !address) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    if (!address?.serviceAreaId) return empty('Prvo izaberite adresu u zoni dostave.');
    const kitchen = await kitchenForCustomer(this.prisma, userId, address.serviceAreaId);
    if (!kitchen) return empty('Za vašu adresu trenutno nema aktivne kuhinje.');
    const book = await effectivePriceBook(this.prisma, address.cityId, new Date());
    if (!book) return empty('Cene za vaš grad još nisu objavljene.');

    const [packages, durations, prices, modes, periods, programs] = await Promise.all([
      this.prisma.packageTemplate.findMany({
        where: { status: 'ACTIVE' },
        include: packageInclude,
        orderBy: [{ displayRank: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.planDuration.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { consumptionDays: 'asc' }],
      }),
      this.prisma.packagePrice.findMany({ where: { priceBookId: book.id } }),
      this.prisma.deliveryModeSetting.findMany({ where: { serviceAreaId: address.serviceAreaId } }),
      this.prisma.deliveryPeriod.findMany({
        where: { serviceAreaId: address.serviceAreaId },
        include: {
          slots: { include: { mealSlot: true } },
          windows: {
            where: { isActive: true },
            orderBy: [{ dayOffset: 'asc' }, { startMinute: 'asc' }],
          },
        },
        orderBy: { sortOrder: 'asc' },
      }),
      this.programs(),
    ]);

    const enabledModes = new Set(modes.filter((m) => m.isEnabled).map((m) => m.mode));
    const activePackages = new Set(packages.map((p) => p.id));
    const activeDurations = new Set(durations.map((d) => d.id));
    const offered = prices.filter(
      (p) =>
        enabledModes.has(p.deliveryMode) &&
        isOfferedCombo(p) &&
        activePackages.has(p.packageTemplateId) &&
        activeDurations.has(p.durationId),
    );
    const minFor = (filter: (p: (typeof offered)[number]) => boolean) => {
      const amounts = offered.filter(filter).map((p) => dec(p.grossAmount));
      return amounts.length ? amounts.reduce((a, b) => (a.lt(b) ? a : b)).toFixed(2) : null;
    };

    return {
      available: true,
      message: null,
      cityName: address.city.name,
      priceBookName: book.name,
      programs,
      packages: packages
        .map((p) => ({
          ...toPackageDto(p),
          fromPrice: minFor((x) => x.packageTemplateId === p.id),
        }))
        .filter((p) => p.fromPrice !== null),
      durations: durations
        .filter((d) => offered.some((p) => p.durationId === d.id))
        .map(toDurationDto),
      modes: MODE_ORDER.map((mode) => {
        const setting = modes.find((m) => m.mode === mode);
        const hasPrice = offered.some((p) => p.deliveryMode === mode);
        const hasWindows = periods.some((p) => p.mode === mode && p.windows.length > 0);
        const available = !!setting?.isEnabled && hasPrice && hasWindows;
        return {
          mode,
          label: MODE_LABELS[mode],
          description: setting?.description ?? '',
          storageNote: setting?.storageNote ?? '',
          available,
          unavailableReason: available
            ? null
            : !setting?.isEnabled
              ? 'Ovaj način dostave trenutno ne nudimo na vašoj adresi.'
              : !hasWindows
                ? 'Nema slobodnih termina za ovaj način dostave.'
                : 'Za ovaj način dostave još nema objavljenih cena.',
        };
      }),
      periods: periods
        .filter((p) => enabledModes.has(p.mode))
        .map((p) => ({
          id: p.id,
          mode: p.mode,
          name: p.name,
          slotCodes: [...p.slots]
            .sort((a, b) => a.mealSlot.sortOrder - b.mealSlot.sortOrder)
            .map((s) => s.mealSlot.code),
          windows: p.windows.map((w) => ({
            id: w.id,
            label: windowLabel(w),
            dayOffset: w.dayOffset,
            weekdays: w.weekdays,
          })),
        })),
      prices: pricesByGroup(offered).map((p) => ({
        priceGroup: p.priceGroup,
        packageTemplateId: p.packageTemplateId,
        durationId: p.durationId,
        portionTier: p.portionTier,
        deliveryMode: p.deliveryMode,
        daysPerWeek: p.daysPerWeek,
        mealDays: mealDays(durations.find((d) => d.id === p.durationId)!, p.daysPerWeek),
        grossAmount: p.grossAmount.toFixed(2),
      })),
    };
  }

  /** Published prices of a city for the website (no address, no surcharges or promotions). */
  async publicPlans(citySlug: string): Promise<PublicPlansDto> {
    const city = await this.prisma.city.findUnique({ where: { slug: citySlug } });
    if (!city || !city.isActive) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const book = await effectivePriceBook(this.prisma, city.id, new Date());
    const [packages, prices, modes, windows] = await Promise.all([
      this.prisma.packageTemplate.findMany({
        where: { status: 'ACTIVE' },
        include: packageInclude,
        orderBy: [{ displayRank: 'asc' }, { name: 'asc' }],
      }),
      book
        ? this.prisma.packagePrice.findMany({
            where: { priceBookId: book.id, duration: { isActive: true } },
            include: { duration: true },
            orderBy: [{ duration: { consumptionDays: 'asc' } }, { daysPerWeek: 'asc' }],
          })
        : Promise.resolve([]),
      this.prisma.deliveryModeSetting.findMany({
        where: { serviceArea: { cityId: city.id, status: 'ACTIVE' }, isEnabled: true },
      }),
      this.prisma.deliveryWindowTemplate.findMany({
        where: {
          isActive: true,
          deliveryPeriod: { mode: 'DAILY', serviceArea: { cityId: city.id, status: 'ACTIVE' } },
        },
        distinct: ['dayOffset', 'startMinute', 'endMinute'],
        orderBy: [{ dayOffset: 'asc' }, { startMinute: 'asc' }],
      }),
    ]);
    const enabled = new Set(modes.map((m) => m.mode));
    return {
      cityName: city.name,
      effectiveFrom: book?.effectiveFrom?.toISOString() ?? null,
      windows: enabled.has('DAILY')
        ? windows.map(({ startMinute, endMinute, dayOffset }) => ({
            startMinute,
            endMinute,
            dayOffset,
          }))
        : [],
      modes: MODE_ORDER.filter((m) => enabled.has(m)).map((mode) => {
        const setting = modes.find((m) => m.mode === mode)!;
        return {
          mode,
          label: MODE_LABELS[mode],
          description: setting.description,
          storageNote: setting.storageNote,
          available: true,
          unavailableReason: null,
        };
      }),
      plans: packages
        .map((p) => {
          const dto = toPackageDto(p);
          return {
            code: dto.code,
            kind: dto.kind,
            name: dto.name,
            description: dto.description,
            slots: dto.slots,
            prices: pricesByGroup(prices)
              .filter(
                (x) =>
                  x.packageTemplateId === p.id && enabled.has(x.deliveryMode) && isOfferedCombo(x),
              )
              .map((x) => ({
                priceGroup: x.priceGroup,
                durationLabel: x.duration.label,
                consumptionDays: mealDays(x.duration, x.daysPerWeek),
                portionTier: x.portionTier,
                deliveryMode: x.deliveryMode,
                daysPerWeek: x.daysPerWeek,
                grossAmount: x.grossAmount.toFixed(2),
                perDay: dec(x.grossAmount)
                  .div(mealDays(x.duration, x.daysPerWeek))
                  .toDecimalPlaces(2)
                  .toFixed(2),
              })),
          };
        })
        .filter((p) => p.prices.length > 0),
    };
  }
}
