/**
 * Estimated daily energy and macro targets (ADR 018). An estimate for planning meals, never a
 * medical recommendation: Mifflin–St Jeor BMR × an activity factor, a moderate goal adjustment
 * with safety floors, and protein by body weight.
 */

export type TSex = 'MALE' | 'FEMALE' | 'UNSPECIFIED';
export type TDailyActivity = 'SEDENTARY' | 'LIGHT' | 'ACTIVE' | 'VERY_ACTIVE';
export type TTrainingType = 'NONE' | 'STRENGTH' | 'CARDIO' | 'MIXED' | 'ENDURANCE' | 'TEAM_SPORTS';
export type TGoal = 'LOSE' | 'MAINTAIN' | 'GAIN';

export type TTargetInput = {
  sex: TSex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  dailyActivity: TDailyActivity;
  trainingDaysPerWeek: number;
  trainingType: TTrainingType;
  goal: TGoal;
  pregnantOrBreastfeeding: boolean;
};

export type TTargets =
  | { status: 'UNDER_18' }
  | {
      status: 'OK';
      bmrKcal: number;
      maintenanceKcal: number;
      targetKcal: number;
      proteinG: number;
      fatG: number;
      carbsG: number;
      /** The goal actually applied (a deficit can be withheld for safety). */
      appliedGoal: TGoal;
      /** False in pregnancy, while breastfeeding and at a low weight for the height. */
      deficitAdvised: boolean;
      notes: string[];
    };

/** Everyday movement, before training. */
export const DAILY_FACTOR: Record<TDailyActivity, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.35,
  ACTIVE: 1.5,
  VERY_ACTIVE: 1.65,
};

/** Added per weekly training day, by type. */
export const TRAINING_FACTOR: Record<TTrainingType, number> = {
  NONE: 0,
  STRENGTH: 0.035,
  CARDIO: 0.045,
  MIXED: 0.04,
  ENDURANCE: 0.055,
  TEAM_SPORTS: 0.05,
};

const MAX_ACTIVITY_FACTOR = 2;
const SEX_CONSTANT: Record<TSex, number> = { MALE: 5, FEMALE: -161, UNSPECIFIED: -78 };
/** Lowest suggested intake when losing weight. */
export const KCAL_FLOOR: Record<TSex, number> = { MALE: 1500, FEMALE: 1200, UNSPECIFIED: 1350 };
const LOSE_FACTOR = 0.85;
const GAIN_FACTOR = 1.1;
const FAT_SHARE = 0.28;

const round10 = (n: number) => Math.round(n / 10) * 10;

export const bmr = (sex: TSex, weightKg: number, heightCm: number, ageYears: number) =>
  10 * weightKg + 6.25 * heightCm - 5 * ageYears + SEX_CONSTANT[sex];

export const activityFactor = (daily: TDailyActivity, trainingDays: number, type: TTrainingType) =>
  Math.min(
    MAX_ACTIVITY_FACTOR,
    DAILY_FACTOR[daily] + (type === 'NONE' ? 0 : Math.min(7, trainingDays) * TRAINING_FACTOR[type]),
  );

export const estimateTargets = (input: TTargetInput): TTargets => {
  if (input.ageYears < 18) return { status: 'UNDER_18' };
  const notes: string[] = [];
  const base = bmr(input.sex, input.weightKg, input.heightCm, input.ageYears);
  const maintenance =
    base * activityFactor(input.dailyActivity, input.trainingDaysPerWeek, input.trainingType);
  const bmi = input.weightKg / (input.heightCm / 100) ** 2;

  let goal = input.goal;
  if (goal === 'LOSE' && input.pregnantOrBreastfeeding) {
    goal = 'MAINTAIN';
    notes.push(
      'Tokom trudnoće i dojenja ne predlažemo smanjen unos; o ishrani se posavetujte sa lekarom.',
    );
  } else if (goal === 'LOSE' && bmi < 18.5) {
    goal = 'MAINTAIN';
    notes.push('Težina je već niska za vašu visinu, pa ne predlažemo smanjen unos.');
  }

  let target = maintenance;
  if (goal === 'LOSE') {
    const floor = Math.max(base, KCAL_FLOOR[input.sex]);
    target = Math.max(maintenance * LOSE_FACTOR, floor);
    if (target > maintenance * LOSE_FACTOR + 1)
      notes.push('Unos smo ograničili na bezbedan minimum; sporije, ali sigurnije.');
  } else if (goal === 'GAIN') {
    target = maintenance * GAIN_FACTOR;
  }
  if (input.pregnantOrBreastfeeding && input.goal !== 'LOSE')
    notes.push('Tokom trudnoće i dojenja potrebe se menjaju; ovo je samo okvirna procena.');

  const strength =
    (input.trainingType === 'STRENGTH' || input.trainingType === 'MIXED') &&
    input.trainingDaysPerWeek >= 3;
  let perKg = input.trainingDaysPerWeek >= 2 && input.trainingType !== 'NONE' ? 1.4 : 1.2;
  if (strength) perKg = 1.6;
  if (goal === 'LOSE') perKg += 0.2;
  if (goal === 'GAIN' && strength) perKg = 1.8;
  perKg = Math.min(perKg, 2);

  const targetKcal = round10(target);
  const proteinG = Math.round(input.weightKg * perKg);
  const fatG = Math.round((targetKcal * FAT_SHARE) / 9);
  const carbsG = Math.max(0, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4));
  return {
    status: 'OK',
    bmrKcal: round10(base),
    maintenanceKcal: round10(maintenance),
    targetKcal,
    proteinG,
    fatG,
    carbsG,
    appliedGoal: goal,
    deficitAdvised: !input.pregnantOrBreastfeeding && bmi >= 18.5,
    notes,
  };
};

/** Full years between two `YYYY-MM-DD` local dates. */
export const ageOn = (birthDate: string, today: string): number => {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
};
