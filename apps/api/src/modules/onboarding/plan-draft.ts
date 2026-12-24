import { type Prisma } from '../../generated/prisma/client.js';
import { isCalorieTier, type TCalorieTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;

/** Draft plan configuration saved step by step in the onboarding wizard (spec §6.3). */
export type TPlanDraft = {
  addressId: string | null;
  programId: string | null;
  packageTemplateId: string | null;
  portionTier: TCalorieTier | null;
  daysPerWeek: 5 | 7 | null;
  deliveryMode: 'DAILY' | 'EVERY_TWO_DAYS' | null;
  windows: Record<string, string>;
  durationId: string | null;
  promoCode: string | null;
  quoteId: string | null;
};

const str = (v: unknown) => (typeof v === 'string' ? v : null);

export const loadPlanDraft = async (db: TDb, userId: string): Promise<TPlanDraft> => {
  const rows = await db.onboardingAnswer.findMany({ where: { userId } });
  const answer = (step: string) =>
    (rows.find((r) => r.step === step)?.answer ?? {}) as Record<string, unknown>;
  const meals = answer('MEAL_PREFERENCES');
  // Chosen together with the plan length (ADR 038).
  const days = answer('PACKAGE_SELECTION').daysPerWeek;
  const windows = answer('DELIVERY_WINDOW').windows;
  const tier = meals.portionTier;
  const mode = answer('DELIVERY_MODE').deliveryMode;
  return {
    addressId: str(answer('ADDRESS').addressId),
    programId: str(answer('PREFERENCES').programId),
    packageTemplateId: str(meals.packageTemplateId),
    portionTier: isCalorieTier(tier) ? tier : null,
    // Answers that are no longer offered (ADR 026, ADR 038) count as not answered yet.
    daysPerWeek: days === 5 || days === 7 ? days : null,
    deliveryMode: mode === 'DAILY' || mode === 'EVERY_TWO_DAYS' ? mode : null,
    windows:
      windows && typeof windows === 'object' && !Array.isArray(windows)
        ? Object.fromEntries(
            Object.entries(windows as Record<string, unknown>).filter(
              (e): e is [string, string] => typeof e[1] === 'string',
            ),
          )
        : {},
    durationId: str(answer('PACKAGE_SELECTION').durationId),
    promoCode: str(answer('PACKAGE_SELECTION').promoCode),
    quoteId: str(answer('REVIEW').quoteId),
  };
};
