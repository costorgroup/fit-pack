/**
 * Onboarding and nutrition texts, answer options and picture keys shared by the web app and
 * the mobile app (ADR 016–019). Picture keys name illustrations in `@fitpack/theme`.
 */

export type TSex = 'MALE' | 'FEMALE' | 'UNSPECIFIED';
export type TActivity = 'SEDENTARY' | 'LIGHT' | 'ACTIVE' | 'VERY_ACTIVE';
export type TTraining = 'NONE' | 'STRENGTH' | 'CARDIO' | 'MIXED' | 'ENDURANCE' | 'TEAM_SPORTS';
export type TGoal = 'LOSE' | 'MAINTAIN' | 'GAIN';

export type TPictureOption<T extends string> = {
  value: T;
  label: string;
  description?: string;
  illustration: string;
};

/** What the customer sees in the stepper: six sections over the nine saved steps. */
export const ONBOARDING_SECTIONS: ReadonlyArray<{
  key: string;
  label: string;
  steps: readonly string[];
}> = [
  { key: 'about', label: 'O vama', steps: ['PROFILE'] },
  { key: 'address', label: 'Adresa', steps: ['ADDRESS'] },
  { key: 'diet', label: 'Ishrana', steps: ['PREFERENCES', 'ALLERGEN_SAFETY'] },
  { key: 'meals', label: 'Obroci', steps: ['MEAL_PREFERENCES'] },
  { key: 'delivery', label: 'Dostava', steps: ['DELIVERY_MODE', 'DELIVERY_WINDOW'] },
  { key: 'plan', label: 'Paket', steps: ['PACKAGE_SELECTION', 'REVIEW'] },
];

export const SEX_OPTIONS: TPictureOption<TSex>[] = [
  { value: 'FEMALE', label: 'Žensko', illustration: 'personFemale' },
  { value: 'MALE', label: 'Muško', illustration: 'personMale' },
  {
    value: 'UNSPECIFIED',
    label: 'Ne želim da kažem',
    description: 'Računamo prosek',
    illustration: 'personNeutral',
  },
];

export const ACTIVITY_OPTIONS: TPictureOption<TActivity>[] = [
  {
    value: 'SEDENTARY',
    label: 'Uglavnom sedim',
    description: 'Kancelarija, auto, malo hodanja.',
    illustration: 'laptop',
  },
  {
    value: 'LIGHT',
    label: 'Malo se krećem',
    description: 'Šetnje, povremeno na nogama.',
    illustration: 'sneaker',
  },
  {
    value: 'ACTIVE',
    label: 'Dosta se krećem',
    description: 'Veći deo dana na nogama.',
    illustration: 'bicycle',
  },
  {
    value: 'VERY_ACTIVE',
    label: 'Fizički posao',
    description: 'Težak fizički rad ceo dan.',
    illustration: 'hardhat',
  },
];

export const TRAINING_OPTIONS: TPictureOption<Exclude<TTraining, 'NONE'>>[] = [
  { value: 'STRENGTH', label: 'Teretana i snaga', illustration: 'dumbbell' },
  { value: 'CARDIO', label: 'Kardio', description: 'Trčanje, bicikl', illustration: 'heartbeat' },
  { value: 'MIXED', label: 'Kombinovano', illustration: 'muscle' },
  {
    value: 'ENDURANCE',
    label: 'Izdržljivost',
    description: 'Maraton, triatlon',
    illustration: 'mountain',
  },
  { value: 'TEAM_SPORTS', label: 'Timski sport', illustration: 'ball' },
];

export const GOAL_OPTIONS: TPictureOption<TGoal>[] = [
  {
    value: 'LOSE',
    label: 'Želim da smršam',
    description: 'Blagi kalorijski deficit, više proteina.',
    illustration: 'flame',
  },
  {
    value: 'MAINTAIN',
    label: 'Održavam težinu',
    description: 'Uravnotežena ishrana za svaki dan.',
    illustration: 'balance',
  },
  {
    value: 'GAIN',
    label: 'Želim da dobijem na masi',
    description: 'Malo više energije i proteina.',
    illustration: 'muscle',
  },
];

export const TRAINING_LABEL: Record<TTraining, string> = {
  NONE: 'Ne treniram',
  STRENGTH: 'Teretana i snaga',
  CARDIO: 'Kardio',
  MIXED: 'Kombinovano',
  ENDURANCE: 'Izdržljivost',
  TEAM_SPORTS: 'Timski sport',
};

export const optionLabel = <T extends string>(
  options: readonly TPictureOption<T>[],
  value: string | null | undefined,
) => options.find((o) => o.value === value)?.label ?? '—';

export const REMINDER_OPTIONS = [
  { value: '', label: 'Ne podsećaj me' },
  { value: '2', label: 'Svake 2 nedelje' },
  { value: '4', label: 'Svake 4 nedelje' },
  { value: '8', label: 'Svakih 8 nedelja' },
] as const;

export const NUTRITION_CONSENT_TEXT =
  'Saglasan/na sam da FitPack čuva moje podatke o telu (datum rođenja, visina, težina, aktivnost i cilj) da bi procenio dnevne potrebe i predložio paket. Podatke mogu da izmenim ili obrišem u svakom trenutku.';

/** Age in full years from a `YYYY-MM-DD` date (local). */
export const ageFrom = (birthDate: string, today = new Date()) => {
  const [y, m, d] = birthDate.split('-').map(Number) as [number, number, number];
  if (!y || !m || !d) return Number.NaN;
  const month = today.getMonth() + 1;
  return today.getFullYear() - y - (month < m || (month === m && today.getDate() < d) ? 1 : 0);
};

/** "72,5" or "72.5" → 72.5 */
export const decimalInput = (value: string) => Number(value.replace(',', '.'));

/** 1 namirnica · 2–4 namirnice · 5+ namirnica (21 namirnica, 22 namirnice). */
export const foodsWord = (n: number) =>
  n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'namirnice' : 'namirnica';

/** Diet programs are admin-defined; pick a picture from the name, plate otherwise. */
export const programIllustration = (name: string) =>
  /vegan|vegetar|biljn/i.test(name)
    ? 'salad'
    : /protein|sport|mišić/i.test(name)
      ? 'protein'
      : 'plate';

export const SLOT_ILLUSTRATIONS: Record<string, string> = {
  BREAKFAST: 'coffee',
  SNACK_1: 'apple',
  LUNCH: 'bowl',
  SNACK_2: 'banana',
  DINNER: 'cloche',
};

export const DELIVERY_MODE_ILLUSTRATIONS: Record<string, string> = {
  DAILY: 'truck',
  EVERY_TWO_DAYS: 'boxes',
};

/** Time-of-day picture from a "HH:MM–HH:MM" window label. */
export const windowIllustration = (label: string) => {
  const hour = Number(/^(\d{1,2})/.exec(label)?.[1] ?? 12);
  if (hour < 10) return 'sunrise';
  if (hour < 16) return 'sun';
  if (hour < 20) return 'sunset';
  return 'moon';
};

export const ALLERGEN_DECLARATION_HINTS = {
  NONE: { hint: 'Obroke biramo bez ograničenja zbog alergena.', illustration: 'shieldCheck' },
  DECLARED: {
    hint: 'Obroke sa vašim alergenima ne nudimo i nikad ih ne zamenjujemo automatski.',
    illustration: 'alert',
  },
  NEEDS_FOLLOW_UP: {
    hint: 'Javiće vam se naš tim pre poručivanja; do tada plaćanje nije moguće.',
    illustration: 'question',
  },
} as const;

export const PORTION_DESCRIPTIONS = {
  STANDARD: 'Uravnotežena porcija za većinu dana.',
  LARGE: 'Oko trećinu više hrane po obroku.',
} as const;

export const WEEKDAY_RANGE: Record<5 | 6 | 7, string> = {
  5: 'Ponedeljak – petak, vikendom ne',
  6: 'Ponedeljak – subota',
  7: 'Svakog dana, i subotom i nedeljom',
};

/** "≈ 1.830 kcal dnevno, 89% vaše procene" */
export const fitText = (fit: { estimatedKcal: number; coveragePercent: number } | undefined) =>
  fit
    ? `≈ ${fit.estimatedKcal.toLocaleString('sr-RS')} kcal dnevno, ${fit.coveragePercent}% vaše procene`
    : null;
