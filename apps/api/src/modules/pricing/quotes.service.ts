import { HttpStatus, Injectable } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { type TApiErrorCode } from '../../common/exceptions/error-codes.js';
import {
  addDays,
  fromDbDate,
  isoWeekday,
  localDateOf,
  localTimeToInstant,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec, roundMoney } from '../catalog/calc/decimal.js';
import { assessProfile } from '../menus/calc/eligibility.js';
import { MenuViewService } from '../menus/menu-view.service.js';
import { profileReasonMessage } from '../menus/messages.js';
import {
  chooseKitchen,
  kitchenForServiceArea,
  loadCustomerSafetyProfile,
  loadKitchenControls,
} from '../menus/safety-data.js';
import { priceForGroup } from './calc/price-group.js';
import { computeQuoteAmounts, type TQuoteWarning } from './calc/quote.js';
import { consumptionDates, firstConsumptionDate, groupDrops } from './calc/schedule.js';
import type {
  CreateQuoteDto,
  QuoteDto,
  QuoteMessageDto,
  QuoteValidationDto,
} from './dto/pricing.dto.js';
import { MODE_LABELS, tierLabel, WEEKDAY_NAMES, windowLabel } from './labels.js';
import { MarginService, toAssumptions } from './margin.service.js';
import { effectivePriceBook } from './price-books.service.js';
import { mealDays } from './calc/duration.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';
import { plannedNutrition } from './calc/planned-nutrition.js';

export const QUOTE_CALC_VERSION = 1;
const QUOTE_TTL_MS = 2 * 60 * 60 * 1000;

const PROMO_MESSAGES: Record<TQuoteWarning, string> = {
  PROMO_MIN_SUBTOTAL: 'Promo kod važi tek iznad minimalnog iznosa porudžbine.',
  PROMO_CAPPED_MAX_DISCOUNT: 'Popust je ograničen na najveći iznos ove promocije.',
  PROMO_CAPPED_BY_MARGIN: 'Popust je umanjen da cena ne bi pala ispod troškova pripreme i dostave.',
  PROMO_MARGIN_UNKNOWN:
    'Popust trenutno ne možemo da primenimo jer troškovi za ovaj paket još nisu potvrđeni.',
};

const fail = (code: TApiErrorCode, message?: string, field?: string) =>
  new AppException(
    code,
    HttpStatus.UNPROCESSABLE_ENTITY,
    message,
    field && message ? { [field]: [message] } : undefined,
  );

type TComputed = {
  dto: Omit<QuoteDto, 'id' | 'createdAt' | 'expiresAt'>;
  row: Omit<Prisma.QuoteUncheckedCreateInput, 'id' | 'createdAt' | 'expiresAt' | 'breakdown'>;
};

/**
 * The one-day trial (ADR 029) is offered once per customer and once per address: an order
 * with a trial plan that is awaiting payment or confirmed, by this customer or by anyone for
 * the same address (same city, street, number and apartment, ignoring case), uses it up.
 */
export const trialUsed = async (
  db: Prisma.TransactionClient | PrismaService,
  userId: string,
  address: { cityId: string; street: string; houseNumber: string; apartment: string | null },
) => {
  const ci = (value: string) => ({ equals: value.trim(), mode: 'insensitive' as const });
  const sameAddress = await db.customerAddress.findMany({
    where: {
      cityId: address.cityId,
      street: ci(address.street),
      houseNumber: ci(address.houseNumber),
      ...(address.apartment?.trim()
        ? { apartment: ci(address.apartment) }
        : { OR: [{ apartment: null }, { apartment: '' }] }),
    },
    select: { id: true },
  });
  const used = await db.order.findFirst({
    where: {
      status: { in: ['PENDING_PAYMENT', 'CONFIRMED'] },
      quote: {
        packagePrice: { duration: { isTrial: true } },
        OR: [{ userId }, { addressId: { in: sameAddress.map((a) => a.id) } }],
      },
    },
    select: { id: true },
  });
  return used !== null;
};

/**
 * Deterministic, server-side quote (spec §8.1, §17.2, ADR 008). The same configuration at
 * the same time gives the same amounts on every client. Safety (checkout stage, spec §9.1)
 * runs here too: an unsafe allergen profile turns into blockers, never a silent price.
 */
@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly margins: MarginService,
    private readonly menus: MenuViewService,
  ) {}

  async compute(
    userId: string,
    emailVerified: boolean,
    input: CreateQuoteDto,
    now = new Date(),
  ): Promise<TComputed> {
    const address = await this.prisma.customerAddress.findFirst({
      where: { id: input.addressId, userId, deletedAt: null },
      include: { city: true },
    });
    if (!address) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    if (!address.serviceAreaId || !address.deliveryZoneId) {
      throw new AppException('ADDRESS_NOT_SERVICEABLE', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const home = await this.prisma.customerProfile.findUnique({ where: { userId } });
    if (home?.cityId && home.cityId !== address.cityId) {
      throw new AppException(
        'ADDRESS_OTHER_CITY',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Adresa nije u vašem gradu dostave. Izaberite adresu u svom gradu.',
      );
    }
    if (!(await kitchenForServiceArea(this.prisma, address.serviceAreaId))) {
      throw new AppException('KITCHEN_UNAVAILABLE', HttpStatus.UNPROCESSABLE_ENTITY);
    }

    const book = await effectivePriceBook(this.prisma, address.cityId, now);
    if (!book) throw fail('PRICE_NOT_AVAILABLE');
    const [pkg, duration, program] = await Promise.all([
      this.prisma.packageTemplate.findUnique({
        where: { id: input.packageTemplateId },
        include: { slots: { include: { mealSlot: true } } },
      }),
      this.prisma.planDuration.findUnique({ where: { id: input.durationId } }),
      input.programId
        ? this.prisma.dietProgram.findUnique({ where: { id: input.programId } })
        : Promise.resolve(null),
    ]);
    if (!pkg || pkg.status !== 'ACTIVE' || !duration || !duration.isActive) {
      throw fail('PRICE_NOT_AVAILABLE');
    }
    if (duration.isTrial && (await trialUsed(this.prisma, userId, address))) {
      throw fail(
        'TRIAL_ALREADY_USED',
        'Test dan je moguć jednom po kupcu i adresi. Izaberite paket od 7 ili 21 dan.',
        'durationId',
      );
    }
    if (input.programId && (!program || !program.isActive)) {
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND, 'Program ishrane ne postoji.');
    }
    const priceGroup = program?.priceGroup ?? 'STANDARD';
    const cells = await this.prisma.packagePrice.findMany({
      where: {
        priceBookId: book.id,
        packageTemplateId: pkg.id,
        durationId: duration.id,
        portionTier: input.portionTier,
        deliveryMode: input.deliveryMode,
        daysPerWeek: input.daysPerWeek,
      },
    });
    const price = priceForGroup(cells, priceGroup);
    if (!price) throw fail('PRICE_NOT_AVAILABLE');

    // ── Delivery mode, periods and windows ────────────────────────────────────
    const mode = await this.prisma.deliveryModeSetting.findUnique({
      where: {
        serviceAreaId_mode: { serviceAreaId: address.serviceAreaId, mode: input.deliveryMode },
      },
    });
    if (!mode?.isEnabled) throw fail('DELIVERY_MODE_UNAVAILABLE');
    const slotIds = new Set(pkg.slots.map((s) => s.mealSlotId));
    const allPeriods = await this.prisma.deliveryPeriod.findMany({
      where: { serviceAreaId: address.serviceAreaId, mode: input.deliveryMode },
      include: { slots: true, windows: { where: { isActive: true } } },
      orderBy: { sortOrder: 'asc' },
    });
    const relevant = allPeriods.filter((p) => p.slots.some((s) => slotIds.has(s.mealSlotId)));
    // One delivery carries every meal of the day (or of two days), ADR 026.
    const periods = relevant.slice(0, 1);
    if (periods.length === 0) throw fail('DELIVERY_MODE_UNAVAILABLE');
    const windows = periods.map((p) => {
      const window = p.windows.find((w) => w.id === input.windows[p.id]);
      if (!window) {
        throw fail('WINDOW_UNAVAILABLE', `Izaberite termin za dostavu „${p.name}”.`, 'windows');
      }
      return window;
    });

    // ── Schedule ───────────────────────────────────────────────────────────────
    // The first delivery must still lie ahead (a "-1 day" window can be today evening).
    let first = firstConsumptionDate({
      now,
      leadHours: mode.orderLeadHours,
      daysPerWeek: input.daysPerWeek,
    });
    const earliestWindow = windows.reduce((a, w) => (w.dayOffset < a.dayOffset ? w : a));
    while (
      localTimeToInstant(addDays(first, earliestWindow.dayOffset), earliestWindow.startMinute) <=
      now
    ) {
      first = consumptionDates(addDays(first, 1), 1, input.daysPerWeek)[0]!;
    }
    // A renewal continues right after the current plan (ADR 030): never earlier than possible.
    if (input.startOn && input.startOn > first) {
      if (input.startOn > addDays(localDateOf(now), 120)) {
        throw fail('VALIDATION_FAILED', 'Početak može biti najviše 120 dana unapred.', 'startOn');
      }
      first = consumptionDates(input.startOn as TLocalDate, 1, input.daysPerWeek)[0]!;
    }
    const days = mealDays(duration, input.daysPerWeek);
    const dates = consumptionDates(first, days, input.daysPerWeek);
    // Kitchen with room for this plan on every date (priority order, ADR 014).
    const mealsPerDay = pkg.slots.reduce((n, slot) => n + slot.quantity, 0);
    const choice = await chooseKitchen(this.prisma, address.serviceAreaId, dates, mealsPerDay);
    const kitchen = choice.kitchen;
    if (!kitchen) {
      throw new AppException(
        'KITCHEN_UNAVAILABLE',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Kuhinje za vašu adresu su popunjene za izabrane dane. Pokušajte sa kasnijim početkom ili nam se javite.',
      );
    }
    const drops = groupDrops(dates, input.deliveryMode, periods.length);
    const deliveries = drops.map((drop) => {
      const period = periods[drop.periodIndex]!;
      const window = windows[drop.periodIndex]!;
      const deliveryDate = addDays(drop.consumptionDates[0]!, window.dayOffset);
      if (!window.weekdays.includes(isoWeekday(deliveryDate))) {
        throw fail(
          'WINDOW_UNAVAILABLE',
          `Termin ${windowLabel(window)} ne postoji za dan „${WEEKDAY_NAMES[isoWeekday(deliveryDate) - 1]}”. Izaberite drugi termin.`,
          'windows',
        );
      }
      return {
        deliveryDate,
        windowLabel: windowLabel(window),
        periodName: period.name,
        consumptionDates: drop.consumptionDates,
      };
    });
    const mealCount = mealsPerDay * days;

    // ── Promotion and margin floor ─────────────────────────────────────────────
    const code = input.promoCode?.trim().toUpperCase() || null;
    const promotion = code ? await this.prisma.promotion.findUnique({ where: { code } }) : null;
    if (
      code &&
      (!promotion ||
        !promotion.isActive ||
        promotion.validFrom > now ||
        (promotion.validTo && promotion.validTo <= now))
    ) {
      throw fail('PROMOTION_INVALID', undefined, 'promoCode');
    }
    if (promotion) await this.assertPromotionLimits(promotion, userId);
    let minGross = null;
    if (promotion) {
      const assumptions = await this.margins.assumptionsFor(kitchen.id, now);
      const reference = await this.margins.referenceCosts(now);
      minGross = this.margins.minGross(
        {
          id: pkg.id,
          slots: pkg.slots.map((s) => ({
            mealSlotId: s.mealSlotId,
            quantity: s.quantity,
            mealCategory: s.mealSlot.mealCategory,
          })),
        },
        {
          vatRatePercent: dec(price.vatRatePercent),
          portionTier: input.portionTier,
          priceGroup,
          durationDays: days,
        },
        { mealCount, dropCount: drops.length },
        { reference, assumptions: assumptions ? toAssumptions(assumptions) : null },
      );
    }
    const surcharge = await this.prisma.zoneSurcharge.findUnique({
      where: {
        priceBookId_deliveryZoneId: {
          priceBookId: book.id,
          deliveryZoneId: address.deliveryZoneId,
        },
      },
    });
    const amounts = computeQuoteAmounts({
      packageGross: dec(price.grossAmount),
      vatRatePercent: dec(price.vatRatePercent),
      surchargePerDrop: dec(surcharge?.amountPerDrop ?? 0),
      dropCount: drops.length,
      promotion: promotion
        ? {
            code: promotion.code,
            kind: promotion.kind,
            value: dec(promotion.value),
            maxDiscountAmount: promotion.maxDiscountAmount
              ? dec(promotion.maxDiscountAmount)
              : null,
            minSubtotal: promotion.minSubtotal ? dec(promotion.minSubtotal) : null,
          }
        : null,
      minGross,
    });

    // ── Safety (checkout stage) and menu coverage ──────────────────────────────
    const labels = new Map(
      (await this.prisma.allergen.findMany()).map((a) => [a.code, a.label] as const),
    );
    const profile = await loadCustomerSafetyProfile(this.prisma, userId);
    const profileSafety = assessProfile(
      profile,
      await loadKitchenControls(this.prisma, kitchen.id),
    );
    const blockers: QuoteMessageDto[] = [];
    const warnings: QuoteMessageDto[] = amounts.warnings.map((w) => ({
      code: w,
      message: PROMO_MESSAGES[w],
    }));
    if (!emailVerified) {
      blockers.push({ code: 'EMAIL_NOT_VERIFIED', message: 'Potvrdite e-poštu pre plaćanja.' });
    }
    if (kitchen.safetyStatus !== 'APPROVED') {
      blockers.push({
        code: 'KITCHEN_NOT_APPROVED',
        message:
          'Kuhinja za vašu adresu još nema odobrenje bezbednosti hrane — poručivanje još nije moguće.',
      });
    }
    if (profileSafety.status !== 'SAFE') {
      blockers.push({
        code:
          profileSafety.status === 'NOT_ELIGIBLE'
            ? 'ALLERGEN_PROFILE_NOT_SERVICEABLE'
            : 'ALLERGEN_REVIEW_REQUIRED',
        message: [
          ...profileSafety.reasons.map((r) => profileReasonMessage(r, labels)),
          'Kontaktirajte podršku — rado ćemo proveriti šta možemo bezbedno da ponudimo.',
        ].join(' '),
      });
    }
    const coverage = await this.menuCoverage(
      userId,
      kitchen.id,
      dates,
      pkg.slots.map((s) => ({ id: s.mealSlotId, label: s.mealSlot.label })),
      input.portionTier,
      program?.id ?? null,
      mode.minHoldingHours,
    );
    warnings.push(...coverage);

    const portionLabel = tierLabel(input.portionTier, pkg.kind);
    const lines = [
      {
        code: 'PACKAGE',
        label: `${pkg.name} · ${duration.label} · ${portionLabel}`,
        amount: amounts.packageAmount.toFixed(2),
      },
      ...(amounts.deliverySurcharge.gt(0)
        ? [
            {
              code: 'DELIVERY_SURCHARGE',
              label: `Dodatak za zonu dostave (${drops.length} × ${dec(surcharge!.amountPerDrop).toFixed(2)})`,
              amount: amounts.deliverySurcharge.toFixed(2),
            },
          ]
        : []),
      ...(amounts.discount.gt(0)
        ? [
            {
              code: 'DISCOUNT',
              label: `Promo kod ${promotion!.code}`,
              amount: amounts.discount.neg().toFixed(2),
            },
          ]
        : []),
    ];
    const last = dates[dates.length - 1]!;
    const dto: TComputed['dto'] = {
      currency: 'RSD',
      priceBookName: book.name,
      packageName: pkg.name,
      durationLabel: duration.label,
      isTrial: duration.isTrial,
      portionTier: input.portionTier,
      portionLabel,
      dailyNutrition: plannedNutrition(
        input.portionTier,
        pkg.slots.map((s) => ({ category: s.mealSlot.mealCategory, quantity: s.quantity })),
        program,
      ),
      deliveryMode: input.deliveryMode,
      deliveryModeLabel: MODE_LABELS[input.deliveryMode],
      daysPerWeek: input.daysPerWeek,
      programName: program?.name ?? null,
      addressLabel: `${address.street} ${address.houseNumber}, ${address.city.name}`,
      consumptionDays: days,
      mealCount,
      dropCount: drops.length,
      firstConsumptionDate: first,
      lastConsumptionDate: last,
      firstDeliveryDate: deliveries[0]!.deliveryDate,
      lines,
      packageAmount: amounts.packageAmount.toFixed(2),
      deliverySurcharge: amounts.deliverySurcharge.toFixed(2),
      discountAmount: amounts.discount.toFixed(2),
      totalAmount: amounts.total.toFixed(2),
      netAmount: amounts.net.toFixed(2),
      vatAmount: amounts.vat.toFixed(2),
      vatRatePercent: dec(price.vatRatePercent).toFixed(2),
      perDay: roundMoney(amounts.total.div(days)).toFixed(2),
      perMeal: roundMoney(amounts.total.div(mealCount)).toFixed(2),
      deliveries,
      warnings,
      blockers,
      canProceedToCheckout: blockers.length === 0,
    };
    return {
      dto,
      row: {
        userId,
        priceBookId: book.id,
        packagePriceId: price.id,
        promotionId: amounts.discount.gt(0) ? promotion!.id : null,
        addressId: address.id,
        deliveryZoneId: address.deliveryZoneId,
        kitchenId: kitchen.id,
        programId: program?.id ?? null,
        deliveryMode: input.deliveryMode,
        portionTier: input.portionTier,
        daysPerWeek: input.daysPerWeek,
        windows: Object.fromEntries(periods.map((p, i) => [p.id, windows[i]!.id])),
        consumptionDays: days,
        mealCount,
        dropCount: drops.length,
        firstConsumptionDate: toDbDate(first),
        firstDeliveryDate: toDbDate(deliveries[0]!.deliveryDate),
        packageAmount: amounts.packageAmount.toFixed(2),
        deliverySurcharge: amounts.deliverySurcharge.toFixed(2),
        discountAmount: amounts.discount.toFixed(2),
        totalAmount: amounts.total.toFixed(2),
        netAmount: amounts.net.toFixed(2),
        vatAmount: amounts.vat.toFixed(2),
        vatRatePercent: price.vatRatePercent,
        warnings: warnings as unknown as Prisma.InputJsonValue,
        blockers: blockers as unknown as Prisma.InputJsonValue,
        calcVersion: QUOTE_CALC_VERSION,
      },
    };
  }

  /** Warns when the menu is not yet published or a day/slot has no safe option. */
  private async menuCoverage(
    userId: string,
    kitchenId: string,
    dates: TLocalDate[],
    slots: { id: string; label: string }[],
    tier: TPortionTier,
    programId: string | null,
    minHoldingHours: number,
  ): Promise<QuoteMessageDto[]> {
    const context = await this.menus.customerContext(userId, programId, minHoldingHours);
    const view = await this.menus.publishedMenu(
      kitchenId,
      dates[0]!,
      dates[dates.length - 1]!,
      context,
    );
    const byDate = new Map(view.days.map((d) => [d.date, d]));
    const published = dates.filter((d) => byDate.has(d));
    const warnings: QuoteMessageDto[] = [];
    if (published.length < dates.length) {
      warnings.push({
        code: 'MENU_NOT_FULLY_PUBLISHED',
        message:
          published.length === 0
            ? 'Meni za vaše dane još nije objavljen; obroke birate kada ga objavimo, pre roka za izbor.'
            : `Meni je objavljen za ${published.length} od ${dates.length} dana; ostale dane objavljujemo pre roka za izbor.`,
      });
    }
    const gaps: string[] = [];
    const outside: string[] = [];
    for (const date of published) {
      const day = byDate.get(date)!;
      for (const slot of slots) {
        const suitable = (day.slots.find((s) => s.slotId === slot.id)?.options ?? []).filter(
          (o) => o.eligibility?.status === 'ELIGIBLE' && o.portionTiers.includes(tier),
        );
        const label = `${slot.label} ${date.slice(8, 10)}.${date.slice(5, 7)}.`;
        if (suitable.length === 0) gaps.push(label);
        else if (view.strictProgram && !suitable.some((o) => o.inProgram)) outside.push(label);
      }
    }
    if (outside.length) {
      warnings.push({
        code: 'NO_PROGRAM_OPTION',
        message: `Za neke obroke u meniju još nema jela iz vašeg programa ishrane (${outside.slice(0, 6).join(', ')}${outside.length > 6 ? ' …' : ''}). Njih birate sami u kalendaru.`,
      });
    }
    if (gaps.length) {
      warnings.push({
        code: 'NO_SAFE_OPTION',
        message: `Za neke obroke nema izbora koji odgovara vašem profilu (${gaps.slice(0, 6).join(', ')}${gaps.length > 6 ? ' …' : ''}). Takve obroke nikad ne zamenjujemo automatski — javićemo vam se.`,
      });
    }
    return warnings;
  }

  /** Redemption limits count orders that were not released (expired or cancelled). */
  private async assertPromotionLimits(
    promotion: {
      id: string;
      maxRedemptions: number | null;
      perCustomerLimit: number;
      firstOrderOnly: boolean;
    },
    userId: string,
  ) {
    const active = { promotionId: promotion.id, releasedAt: null };
    if (
      promotion.maxRedemptions !== null &&
      (await this.prisma.promotionRedemption.count({ where: active })) >= promotion.maxRedemptions
    ) {
      throw fail('PROMOTION_INVALID', 'Promo kod je iskorišćen do kraja.', 'promoCode');
    }
    if (
      (await this.prisma.promotionRedemption.count({ where: { ...active, userId } })) >=
      promotion.perCustomerLimit
    ) {
      throw fail('PROMOTION_INVALID', 'Ovaj promo kod ste već iskoristili.', 'promoCode');
    }
    if (
      promotion.firstOrderOnly &&
      (await this.prisma.order.count({ where: { userId, status: 'CONFIRMED' } })) > 0
    ) {
      throw fail('PROMOTION_INVALID', 'Promo kod važi samo za prvu porudžbinu.', 'promoCode');
    }
  }

  async create(
    userId: string,
    emailVerified: boolean,
    input: CreateQuoteDto,
    options: { renewalOfSubscriptionId?: string } = {},
  ): Promise<QuoteDto> {
    const now = new Date();
    const { dto, row } = await this.compute(userId, emailVerified, input, now);
    const saved = await this.prisma.quote.create({
      data: {
        ...row,
        renewalOfSubscriptionId: options.renewalOfSubscriptionId ?? null,
        expiresAt: new Date(now.getTime() + QUOTE_TTL_MS),
        breakdown: { input, view: dto } as unknown as Prisma.InputJsonValue,
      },
    });
    return {
      id: saved.id,
      createdAt: saved.createdAt.toISOString(),
      expiresAt: saved.expiresAt.toISOString(),
      ...dto,
    };
  }

  async get(userId: string, id: string): Promise<QuoteDto> {
    const quote = await this.prisma.quote.findFirst({ where: { id, userId } });
    if (!quote) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const { view } = quote.breakdown as unknown as { view: TComputed['dto'] };
    return {
      id: quote.id,
      createdAt: quote.createdAt.toISOString(),
      expiresAt: quote.expiresAt.toISOString(),
      ...view,
    };
  }

  /** Re-runs the calculation now; the quote stays valid only if nothing material changed. */
  async validate(userId: string, emailVerified: boolean, id: string): Promise<QuoteValidationDto> {
    const quote = await this.prisma.quote.findFirst({ where: { id, userId } });
    if (!quote) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const reasons: QuoteMessageDto[] = [];
    if (quote.expiresAt <= new Date()) {
      reasons.push({ code: 'QUOTE_EXPIRED', message: 'Ponuda je istekla. Izračunajte je ponovo.' });
    }
    const { input } = quote.breakdown as unknown as { input: CreateQuoteDto };
    try {
      const { dto, row } = await this.compute(userId, emailVerified, input);
      if (
        row.priceBookId !== quote.priceBookId ||
        dto.totalAmount !== quote.totalAmount.toFixed(2)
      ) {
        reasons.push({ code: 'PRICE_CHANGED', message: `Cena je sada ${dto.totalAmount} RSD.` });
      }
      if (row.kitchenId !== quote.kitchenId) {
        reasons.push({
          code: 'KITCHEN_CHANGED',
          message: 'Kuhinja za vaš plan se promenila (kapacitet). Izračunajte ponudu ponovo.',
        });
      }
      if (fromDbDate(quote.firstConsumptionDate) !== dto.firstConsumptionDate) {
        reasons.push({ code: 'SCHEDULE_CHANGED', message: 'Prvi dan isporuke se promenio.' });
      }
      reasons.push(...dto.blockers);
    } catch (error) {
      if (error instanceof AppException) {
        const body = error.getResponse() as { code: string; message: string };
        reasons.push({ code: body.code, message: body.message });
      } else {
        throw error;
      }
    }
    return { valid: reasons.length === 0, reasons };
  }
}
