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

/** Packages differ by sex, so there are two answers; `UNSPECIFIED` remains only in old profiles. */
export const SEX_OPTIONS: TPictureOption<TSex>[] = [
  { value: 'FEMALE', label: 'Žensko', illustration: 'personFemale' },
  { value: 'MALE', label: 'Muško', illustration: 'personMale' },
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
export const programIllustration = (name: string) => {
  if (/rib|morsk/i.test(name)) return 'fish';
  if (/keto/i.test(name)) return 'avocado';
  if (/vegan|biljn/i.test(name)) return 'broccoli';
  if (/vegetar/i.test(name)) return 'salad';
  if (/protein|sport|mišić/i.test(name)) return 'protein';
  return 'plate';
};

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

export const WEEKDAY_RANGE: Record<5 | 6 | 7, string> = {
  5: 'Ponedeljak – petak, vikendom ne',
  6: 'Ponedeljak – subota',
  7: 'Svakog dana, i subotom i nedeljom',
};

/** Steps the customer goes through; one the server has answered itself is left out (ADR 044). */
export const askedSteps = (onboarding: { steps: { step: string; available: boolean }[] }) =>
  onboarding.steps.filter((s) => s.available).map((s) => s.step);

/**
 * Names of the screens inside a step, as listed in the stepper. Those in `base` are listed even
 * before the step is opened; the others appear when an answer asks for them.
 */
export const ONBOARDING_SCREENS: Record<
  string,
  { base: readonly string[]; labels: Record<string, string> }
> = {
  PROFILE: {
    base: ['name', 'body', 'phone'],
    labels: {
      name: 'Ime',
      body: 'Preporuka kalorija',
      sex: 'Pol',
      birth: 'Datum rođenja',
      height: 'Visina',
      weight: 'Težina',
      activity: 'Kretanje',
      training: 'Treninzi',
      trainingType: 'Vrsta treninga',
      goal: 'Cilj',
      pregnancy: 'Trudnoća i dojenje',
      results: 'Vaša procena',
      phone: 'Telefon',
    },
  },
  ADDRESS: {
    base: ['city', 'pin', 'street', 'extras'],
    labels: {
      city: 'Grad',
      list: 'Izbor adrese',
      pin: 'Mesto na mapi',
      street: 'Ulica i broj',
      extras: 'Detalji za dostavljača',
    },
  },
  PREFERENCES: {
    base: ['program', 'exclusions'],
    labels: { program: 'Vrsta ishrane', exclusions: 'Šta ne jedete' },
  },
  ALLERGEN_SAFETY: {
    base: ['declaration'],
    labels: { declaration: 'Alergije', list: 'Vaši alergeni', policy: 'Pravila o alergenima' },
  },
  MEAL_PREFERENCES: {
    base: ['package', 'level'],
    labels: { package: 'Broj obroka', meals: 'Koji obroci', level: 'Kalorije' },
  },
  DELIVERY_MODE: { base: ['mode'], labels: { mode: 'Način dostave' } },
  DELIVERY_WINDOW: { base: ['window'], labels: { window: 'Termin' } },
  PACKAGE_SELECTION: { base: ['duration'], labels: { duration: 'Trajanje' } },
  REVIEW: { base: ['review'], labels: { review: 'Pregled i cena' } },
};

/** Name of a screen; delivery windows have one screen per period, named by number. */
export const onboardingScreenLabel = (step: string, key: string, index: number, count: number) =>
  ONBOARDING_SCREENS[step]?.labels[key] ?? (count > 1 ? `Termin ${index + 1}` : 'Termin');

/**
 * Filled part (0–1) of a section. It only grows: finished steps and screens already seen stay
 * filled when the customer goes back to change something.
 */
export const sectionProgress = (
  steps: readonly string[],
  completed: ReadonlySet<string>,
  seen: Readonly<Record<string, { count: number; of: number }>>,
) => {
  if (steps.length === 0) return 0;
  const parts = steps.map((s) => {
    if (completed.has(s)) return 1;
    const part = seen[s];
    // The open screen counts as half answered.
    return part && part.count > 0 ? (part.count - 0.5) / Math.max(part.of, part.count) : 0;
  });
  return parts.reduce((sum, p) => sum + p, 0) / steps.length;
};

type TFoodTile = {
  id: string;
  name: string;
  category: string | null;
  illustration: string | null;
  svgMarkup: string | null;
};

/** "Losos, file" is "Losos" on a tile, unless two tiles would then read the same. */
const shortNames = (names: readonly string[]) => {
  const short = names.map((name) => name.split(',')[0]!.trim());
  return names.map((name, i) =>
    short.filter((s) => s === short[i]).length > 1 ? name : short[i]!,
  );
};

/** "Foods I do not eat" by ingredient category, in the order they arrive in. */
export const groupFoodTiles = <T extends TFoodTile>(tiles: readonly T[]) => {
  const names = shortNames(tiles.map((t) => t.name));
  const groups = new Map<string, { name: string; tiles: (T & { label: string })[] }>();
  tiles.forEach((tile, i) => {
    const name = tile.category ?? 'Ostalo';
    const group = groups.get(name) ?? { name, tiles: [] };
    group.tiles.push({ ...tile, label: names[i]! });
    groups.set(name, group);
  });
  return [...groups.values()];
};

type TAddress = {
  street: string;
  houseNumber: string | null;
  district: string | null;
  lat: number;
  lng: number;
};

/** A found address as a line of the suggestion list. */
export const addressSuggestion = <T extends TAddress>(address: T) => ({
  key: `${address.lat},${address.lng},${address.houseNumber ?? ''}`,
  label: [address.street, address.houseNumber].filter(Boolean).join(' '),
  description: address.district ?? undefined,
  address,
});
