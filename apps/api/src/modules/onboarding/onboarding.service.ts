import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type OnboardingState, type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { normalizeSerbianPhone } from '../../common/phone/serbian-phone.js';
import { PrismaService } from '../../database/prisma.service.js';
import { FoodProfileService } from '../catalog/food-profile.service.js';
import type { CreateQuoteDto, PlanOptionsDto, QuoteDto } from '../pricing/dto/pricing.dto.js';
import { PlanOptionsService } from '../pricing/plan-options.service.js';
import { MODE_ORDER } from '../pricing/labels.js';
import { QuotesService } from '../pricing/quotes.service.js';
import type {
  AddressStepDto,
  AllergenStepDto,
  DeliveryModeStepDto,
  DeliveryWindowStepDto,
  MealsStepDto,
  OnboardingDto,
  PackageStepDto,
  PreferencesStepDto,
  ProfileStepDto,
  ReviewStepDto,
} from './dto/onboarding.dto.js';
import { loadPlanDraft, type TPlanDraft } from './plan-draft.js';

/** Wizard order (spec §6.3). */
export const WIZARD_STEPS: OnboardingState[] = [
  'PROFILE',
  'ADDRESS',
  'PREFERENCES',
  'ALLERGEN_SAFETY',
  'MEAL_PREFERENCES',
  'DELIVERY_MODE',
  'DELIVERY_WINDOW',
  'PACKAGE_SELECTION',
  'REVIEW',
];
const SCHEMA_VERSION = 1;

const indexOf = (state: OnboardingState) =>
  state === 'NOT_STARTED'
    ? -1
    : state === 'COMPLETE'
      ? WIZARD_STEPS.length
      : WIZARD_STEPS.indexOf(state);

/** State after completing `step`: never moves backwards when an earlier step is edited. */
export const nextState = (current: OnboardingState, step: OnboardingState): OnboardingState => {
  const following = WIZARD_STEPS[WIZARD_STEPS.indexOf(step) + 1] ?? 'COMPLETE';
  return indexOf(following) > indexOf(current) ? following : current;
};

/**
 * Step that must be confirmed again when an answer changes (dependent choices may no longer
 * be valid: a new package can need other delivery periods, a new mode other windows …).
 */
const INVALIDATES: Partial<Record<OnboardingState, OnboardingState>> = {
  ADDRESS: 'DELIVERY_MODE',
  PREFERENCES: 'REVIEW',
  ALLERGEN_SAFETY: 'REVIEW',
  MEAL_PREFERENCES: 'DELIVERY_MODE',
  DELIVERY_MODE: 'DELIVERY_WINDOW',
  DELIVERY_WINDOW: 'REVIEW',
  PACKAGE_SELECTION: 'REVIEW',
};

/** State after saving `step`; `changed` rewinds to the first dependent step if needed. */
export const stateAfterSave = (
  current: OnboardingState,
  step: OnboardingState,
  changed: boolean,
): OnboardingState => {
  const forward = nextState(current, step);
  const target = INVALIDATES[step];
  if (!changed || !target) return forward;
  return indexOf(target) < indexOf(forward) ? target : forward;
};

const conflict = (message: string) => new AppException('CONFLICT', HttpStatus.CONFLICT, message);
const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly foodProfile: FoodProfileService,
    private readonly planOptions: PlanOptionsService,
    private readonly quotes: QuotesService,
  ) {}

  async get(userId: string): Promise<OnboardingDto> {
    const [user, profile, draft] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      this.prisma.customerProfile.findUnique({ where: { userId } }),
      loadPlanDraft(this.prisma, userId),
    ]);
    const state = profile?.onboardingState ?? 'NOT_STARTED';
    const effective = state === 'NOT_STARTED' ? 'PROFILE' : state;
    // With one delivery mode there is nothing to ask: `skipOnlyMode` has already answered.
    const modeAsked =
      indexOf(effective) <= indexOf('DELIVERY_MODE') || !(await this.isOnlyMode(draft));
    return {
      state: effective,
      steps: WIZARD_STEPS.map((step) => ({
        step,
        completed: indexOf(effective) > indexOf(step),
        available: step !== 'DELIVERY_MODE' || modeAsked,
      })),
      displayName: profile?.displayName ?? null,
      phoneE164: user.phoneE164,
      addressId: draft.addressId,
      allergenDeclaration: profile?.allergenDeclaration ?? null,
      plan: {
        programId: draft.programId,
        packageTemplateId: draft.packageTemplateId,
        portionTier: draft.portionTier,
        daysPerWeek: draft.daysPerWeek,
        deliveryMode: draft.deliveryMode,
        windows: draft.windows,
        durationId: draft.durationId,
        promoCode: draft.promoCode,
        quoteId: draft.quoteId,
      },
    };
  }

  /** Stores one step's answer and moves the wizard state (inside the caller's transaction). */
  private record = async (
    tx: Prisma.TransactionClient,
    userId: string,
    step: OnboardingState,
    answer: Prisma.InputJsonValue,
  ) => {
    const profile = await tx.customerProfile.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    const current = profile.onboardingState === 'NOT_STARTED' ? 'PROFILE' : profile.onboardingState;
    if (step !== 'PROFILE' && indexOf(current) < indexOf(step)) {
      throw conflict('Prvo završite prethodne korake.');
    }
    const previous = await tx.onboardingAnswer.findUnique({
      where: { userId_step: { userId, step } },
    });
    const changed = !previous || !same(previous.answer, answer);
    await tx.customerProfile.update({
      where: { userId },
      data: { onboardingState: stateAfterSave(profile.onboardingState, step, changed) },
    });
    await tx.onboardingAnswer.upsert({
      where: { userId_step: { userId, step } },
      update: { schemaVersion: SCHEMA_VERSION, answer },
      create: { userId, step, schemaVersion: SCHEMA_VERSION, answer },
    });
  };

  /** Is the answered delivery mode the only one the area offers? */
  private isOnlyMode = async (draft: TPlanDraft) => {
    if (!draft.deliveryMode || !draft.addressId) return false;
    const address = await this.prisma.customerAddress.findUnique({
      where: { id: draft.addressId },
      select: { serviceAreaId: true },
    });
    if (!address?.serviceAreaId) return false;
    const enabled = await this.prisma.deliveryModeSetting.findMany({
      where: {
        serviceAreaId: address.serviceAreaId,
        isEnabled: true,
        mode: { in: [...MODE_ORDER] },
      },
    });
    return enabled.length === 1 && enabled[0]!.mode === draft.deliveryMode;
  };

  /** Answers the delivery-mode step for the customer when only one mode can be chosen (ADR 044). */
  private skipOnlyMode = async (userId: string) => {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId } });
    if (profile?.onboardingState !== 'DELIVERY_MODE') return;
    const draft = await loadPlanDraft(this.prisma, userId);
    const options = await this.planOptions.forUser(userId, draft.addressId);
    const [mode, ...others] = options.modes.filter((m) => m.available);
    if (!mode || others.length > 0) return;
    const hasPrice = options.prices.some(
      (p) =>
        p.packageTemplateId === draft.packageTemplateId &&
        p.portionTier === draft.portionTier &&
        p.deliveryMode === mode.mode,
    );
    if (!hasPrice) return;
    await this.prisma.$transaction((tx) =>
      this.record(tx, userId, 'DELIVERY_MODE', { deliveryMode: mode.mode }),
    );
  };

  private save = async (userId: string, step: OnboardingState, answer: Prisma.InputJsonValue) => {
    await this.prisma.$transaction((tx) => this.record(tx, userId, step, answer));
    await this.skipOnlyMode(userId);
    return this.get(userId);
  };

  async saveProfile(userId: string, dto: ProfileStepDto): Promise<OnboardingDto> {
    let phoneE164: string | null = null;
    if (dto.phone?.trim()) {
      phoneE164 = normalizeSerbianPhone(dto.phone);
      if (!phoneE164) invalidPhone();
    }
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      await tx.user.update({
        where: { id: userId },
        data: {
          phoneE164,
          phoneVerifiedAt: phoneE164 && phoneE164 === user.phoneE164 ? user.phoneVerifiedAt : null,
        },
      });
      await this.record(tx, userId, 'PROFILE', { displayName: dto.displayName.trim(), phoneE164 });
      await tx.customerProfile.update({
        where: { userId },
        data: { displayName: dto.displayName.trim() },
      });
    });
    return this.get(userId);
  }

  async saveAddress(userId: string, dto: AddressStepDto): Promise<OnboardingDto> {
    const address = await this.prisma.customerAddress.findFirst({
      where: { id: dto.addressId, userId, deletedAt: null },
    });
    if (!address) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    if (!address.deliveryZoneId) {
      throw new AppException('ADDRESS_NOT_SERVICEABLE', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId } });
    if (profile?.cityId && profile.cityId !== address.cityId) {
      throw new AppException('ADDRESS_OTHER_CITY', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    return this.save(userId, 'ADDRESS', { addressId: address.id });
  }

  async savePreferences(userId: string, dto: PreferencesStepDto, req: Request) {
    if (dto.programId) {
      const program = await this.prisma.dietProgram.findUnique({ where: { id: dto.programId } });
      if (!program?.isActive) throw invalid('programId', 'Program nije dostupan.');
    }
    await this.assertReached(userId, 'PREFERENCES');
    await this.foodProfile.setExclusions(userId, dto.excludedIngredients, req);
    return this.save(userId, 'PREFERENCES', {
      programId: dto.programId ?? null,
      excluded: [...new Set(dto.excludedIngredients.map((e) => e.ingredientId))].sort(),
    });
  }

  async saveAllergens(userId: string, dto: AllergenStepDto, req: Request) {
    await this.assertReached(userId, 'ALLERGEN_SAFETY');
    await this.foodProfile.setAllergens(userId, dto, req);
    // The answer row only marks completion; allergens live in their own relation (§7.2).
    return this.save(userId, 'ALLERGEN_SAFETY', {
      declaration: dto.declaration,
      allergenCount: new Set(dto.allergenCodes).size,
    });
  }

  private assertReached = async (userId: string, step: OnboardingState) => {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId } });
    const current = profile?.onboardingState ?? 'NOT_STARTED';
    if (indexOf(current === 'NOT_STARTED' ? 'PROFILE' : current) < indexOf(step)) {
      throw conflict('Prvo završite prethodne korake.');
    }
  };

  private options = async (userId: string, draft: TPlanDraft): Promise<PlanOptionsDto> => {
    const options = await this.planOptions.forUser(userId, draft.addressId);
    if (!options.available) throw conflict(options.message ?? 'Ponuda nije dostupna.');
    return options;
  };

  async saveMeals(userId: string, dto: MealsStepDto) {
    const draft = await loadPlanDraft(this.prisma, userId);
    const options = await this.options(userId, draft);
    if (!options.packages.some((p) => p.id === dto.packageTemplateId)) {
      throw invalid('packageTemplateId', 'Paket nije dostupan.');
    }
    if (
      !options.prices.some(
        (p) => p.packageTemplateId === dto.packageTemplateId && p.portionTier === dto.portionTier,
      )
    ) {
      throw invalid('portionTier', 'Ovaj paket nije u ponudi za izabrani broj kalorija.');
    }
    return this.save(userId, 'MEAL_PREFERENCES', { ...dto });
  }

  async saveDeliveryMode(userId: string, dto: DeliveryModeStepDto) {
    const draft = await loadPlanDraft(this.prisma, userId);
    const options = await this.options(userId, draft);
    const mode = options.modes.find((m) => m.mode === dto.deliveryMode);
    if (!mode?.available) {
      throw invalid('deliveryMode', mode?.unavailableReason ?? 'Način dostave nije dostupan.');
    }
    if (
      !options.prices.some(
        (p) =>
          p.packageTemplateId === draft.packageTemplateId &&
          p.portionTier === draft.portionTier &&
          p.deliveryMode === dto.deliveryMode,
      )
    ) {
      throw invalid('deliveryMode', 'Ovaj način dostave ne postoji za izabrani paket.');
    }
    return this.save(userId, 'DELIVERY_MODE', { ...dto });
  }

  /** The one delivery period of the chosen mode that carries the package's meals (ADR 026). */
  static relevantPeriods = (options: PlanOptionsDto, draft: TPlanDraft) => {
    const pkg = options.packages.find((p) => p.id === draft.packageTemplateId);
    const codes = new Set(pkg?.slots.map((s) => s.code) ?? []);
    const periods = options.periods.filter(
      (p) => p.mode === draft.deliveryMode && p.slotCodes.some((c) => codes.has(c)),
    );
    return periods.slice(0, 1);
  };

  async saveWindows(userId: string, dto: DeliveryWindowStepDto) {
    const draft = await loadPlanDraft(this.prisma, userId);
    const options = await this.options(userId, draft);
    const periods = OnboardingService.relevantPeriods(options, draft);
    if (periods.length === 0) throw conflict('Prvo izaberite paket i način dostave.');
    const windows: Record<string, string> = {};
    for (const period of periods) {
      const chosen = dto.windows[period.id];
      if (!chosen || !period.windows.some((w) => w.id === chosen)) {
        throw invalid('windows', `Izaberite termin za dostavu „${period.name}”.`);
      }
      windows[period.id] = chosen;
    }
    return this.save(userId, 'DELIVERY_WINDOW', { windows });
  }

  private quoteInput = (draft: TPlanDraft): CreateQuoteDto => {
    if (
      !draft.addressId ||
      !draft.packageTemplateId ||
      !draft.portionTier ||
      !draft.daysPerWeek ||
      !draft.deliveryMode ||
      !draft.durationId
    ) {
      throw conflict('Plan još nije potpuno podešen. Izaberite paket, kalorije i trajanje.');
    }
    return {
      addressId: draft.addressId,
      packageTemplateId: draft.packageTemplateId,
      durationId: draft.durationId,
      portionTier: draft.portionTier,
      deliveryMode: draft.deliveryMode,
      daysPerWeek: draft.daysPerWeek,
      programId: draft.programId,
      windows: draft.windows,
      promoCode: draft.promoCode,
    };
  };

  async savePackage(userId: string, emailVerified: boolean, dto: PackageStepDto) {
    const draft = await loadPlanDraft(this.prisma, userId);
    await this.assertReached(userId, 'PACKAGE_SELECTION');
    const promoCode = dto.promoCode?.trim().toUpperCase() || null;
    // Dry run: surfaces price, window or promo problems on this step, nothing is stored.
    await this.quotes.compute(
      userId,
      emailVerified,
      this.quoteInput({
        ...draft,
        durationId: dto.durationId,
        daysPerWeek: dto.daysPerWeek,
        promoCode,
      }),
    );
    return this.save(userId, 'PACKAGE_SELECTION', {
      durationId: dto.durationId,
      daysPerWeek: dto.daysPerWeek,
      promoCode,
    });
  }

  /** Persists a quote for the saved draft (review step). */
  async quote(userId: string, emailVerified: boolean): Promise<QuoteDto> {
    await this.assertReached(userId, 'REVIEW');
    const draft = await loadPlanDraft(this.prisma, userId);
    return this.quotes.create(userId, emailVerified, this.quoteInput(draft));
  }

  async saveReview(userId: string, emailVerified: boolean, dto: ReviewStepDto) {
    const result = await this.quotes.validate(userId, emailVerified, dto.quoteId);
    if (!result.valid) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        result.reasons.map((r) => r.message).join(' '),
      );
    }
    return this.save(userId, 'REVIEW', { quoteId: dto.quoteId });
  }
}

const invalidPhone = (): never => {
  throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    phone: ['Unesite ispravan broj telefona (npr. 064 123 4567).'],
  });
};
