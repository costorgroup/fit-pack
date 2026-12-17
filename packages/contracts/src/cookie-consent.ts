/**
 * Cookie consent decision logic shared by the website, the customer app, admin and mobile
 * (ADR 037). Pure functions only: no browser or native APIs, so every platform evaluates a
 * stored decision the same way and always fails closed (necessary only).
 */

/** The one category that is always on. */
export const NECESSARY_CATEGORY_KEY = 'necessary';
/** Surfaces that record their own decision. Consent is never shared between them. */
export const CONSENT_APPLICATIONS = ['WEBSITE', 'APP', 'ADMIN', 'MOBILE'] as const;
export type TConsentApplication = (typeof CONSENT_APPLICATIONS)[number];
/** Where a registry entry is used; `API` covers cookies set by the API host itself. */
export const COOKIE_APPLICATIONS = ['WEBSITE', 'APP', 'ADMIN', 'API', 'MOBILE'] as const;
export type TCookieApplication = (typeof COOKIE_APPLICATIONS)[number];

export const CONSENT_DECISIONS = ['ACCEPT_ALL', 'NECESSARY_ONLY', 'CUSTOM', 'WITHDRAW'] as const;
export type TConsentDecision = (typeof CONSENT_DECISIONS)[number];

/** First-party cookie holding this browser's decision (one per web origin). */
export const CONSENT_COOKIE_NAME = 'fp-consent';
/** A decision is asked for again after this many days. */
export const CONSENT_MAX_AGE_DAYS = 365;
const DAY_MS = 86_400_000;

export const COOKIE_TECHNOLOGY_LABELS = {
  HTTP_COOKIE: 'HTTP kolačić',
  LOCAL_STORAGE: 'Lokalna memorija pregledača',
  SESSION_STORAGE: 'Memorija sesije pregledača',
  INDEXED_DB: 'IndexedDB',
  DEVICE_STORAGE: 'Memorija uređaja',
  SDK: 'Softverski paket (SDK)',
  PIXEL: 'Piksel',
} as const;
export type TCookieTechnology = keyof typeof COOKIE_TECHNOLOGY_LABELS;

export type TCookieDurationUnit =
  | 'SESSION'
  | 'MINUTES'
  | 'HOURS'
  | 'DAYS'
  | 'MONTHS'
  | 'YEARS'
  | 'PERSISTENT';

export type TConsentDefinition = {
  id: string;
  name: string;
  label: string;
  provider: string;
  party: 'FIRST_PARTY' | 'THIRD_PARTY';
  technology: TCookieTechnology;
  purpose: string;
  privacyPolicyUrl: string | null;
  domain: string | null;
  durationUnit: TCookieDurationUnit;
  durationValue: number | null;
  applications: readonly string[];
};

export type TConsentCategory = {
  key: string;
  label: string;
  description: string;
  required: boolean;
  /** Consent version: rises only on a material change of this category. */
  version: number;
  definitions: readonly TConsentDefinition[];
};

/** Published configuration for one application. */
export type TConsentConfig = {
  revisionId: string;
  revisionNumber: number;
  publishedAt: string;
  categories: readonly TConsentCategory[];
};

/** What is kept in the consent cookie / device storage. No personal data. */
export type TStoredConsent = {
  /** Storage format. */
  v: 1;
  /** Random id that links this browser's receipts on the server (never a user id). */
  id: string;
  /** Revision number the decision was made on. */
  rev: number;
  /** Decided at / expires at (epoch ms). */
  at: number;
  exp: number;
  /** Per optional category: [granted, category version]. */
  c: Record<string, [0 | 1, number]>;
  /** 1 while the server has not confirmed this decision yet (withdrawals apply anyway). */
  p?: 1;
};

export type TConsentState = {
  /** Effective permission per category key; `necessary` is always true. */
  grants: Readonly<Record<string, boolean>>;
  /** Show the banner: no valid decision covers every optional category on offer. */
  needsDecision: boolean;
  /** Optional categories exist for this application. */
  hasOptional: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY = /^[a-z][a-z0-9_]{1,39}$/;

/** Strict parser: anything unexpected yields `null` (treated as "no decision"). */
export const parseStoredConsent = (raw: string | null | undefined): TStoredConsent | null => {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw.startsWith('%7B') ? decodeURIComponent(raw) : raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || value.v !== 1) return null;
  const { id, rev, at, exp, c, p } = value;
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  if (!Number.isInteger(rev) || (rev as number) < 1) return null;
  if (!Number.isFinite(at) || !Number.isFinite(exp) || (exp as number) <= (at as number))
    return null;
  if (!isRecord(c)) return null;
  const choices: TStoredConsent['c'] = {};
  for (const [key, choice] of Object.entries(c)) {
    if (!KEY.test(key) || key === NECESSARY_CATEGORY_KEY) return null;
    if (!Array.isArray(choice) || choice.length !== 2) return null;
    const [granted, version] = choice as unknown[];
    if ((granted !== 0 && granted !== 1) || !Number.isInteger(version) || (version as number) < 1)
      return null;
    choices[key] = [granted, version as number];
  }
  return {
    v: 1,
    id,
    rev: rev as number,
    at: at as number,
    exp: exp as number,
    c: choices,
    ...(p === 1 ? { p: 1 as const } : {}),
  };
};

export const serializeStoredConsent = (consent: TStoredConsent): string =>
  encodeURIComponent(JSON.stringify(consent));

const necessaryOnly = (config: TConsentConfig | null): Record<string, boolean> =>
  Object.fromEntries(
    (config?.categories ?? []).map((category) => [category.key, category.required]),
  );

/**
 * Effective consent. Fails closed: no configuration, no (valid) decision, an expired decision
 * or a category whose consent version changed since it was granted all mean "not granted".
 * A stored refusal stays a refusal whatever the version; it never turns into a grant.
 */
export const evaluateConsent = (
  config: TConsentConfig | null,
  stored: TStoredConsent | null,
  now: number = Date.now(),
): TConsentState => {
  const grants: Record<string, boolean> = {
    [NECESSARY_CATEGORY_KEY]: true,
    ...necessaryOnly(config),
  };
  const optional = (config?.categories ?? []).filter((category) => !category.required);
  if (!config || optional.length === 0) {
    return { grants, needsDecision: false, hasOptional: false };
  }
  if (!stored || stored.exp <= now) return { grants, needsDecision: true, hasOptional: true };
  let needsDecision = false;
  for (const category of optional) {
    const choice = stored.c[category.key];
    if (!choice) {
      needsDecision = true;
      continue;
    }
    const [granted, version] = choice;
    if (granted === 1 && version === category.version) grants[category.key] = true;
    // An old grant does not cover a materially changed purpose: ask again.
    else if (granted === 1) needsDecision = true;
  }
  return { grants, needsDecision, hasOptional: true };
};

/** The stored form of a choice made on `config` (unknown keys are dropped). */
export const buildStoredConsent = (
  config: TConsentConfig,
  selection: Readonly<Record<string, boolean>>,
  consentId: string,
  now: number = Date.now(),
  pending = false,
): TStoredConsent => ({
  v: 1,
  id: consentId,
  rev: config.revisionNumber,
  at: now,
  exp: now + CONSENT_MAX_AGE_DAYS * DAY_MS,
  c: Object.fromEntries(
    config.categories
      .filter((category) => !category.required)
      .map((category) => [category.key, [selection[category.key] ? 1 : 0, category.version]]),
  ),
  ...(pending ? { p: 1 as const } : {}),
});

/** Which decision a selection represents, for the receipt. */
export const classifyDecision = (
  config: TConsentConfig,
  selection: Readonly<Record<string, boolean>>,
  previous: TStoredConsent | null,
): TConsentDecision => {
  const optional = config.categories.filter((category) => !category.required);
  const granted = optional.filter((category) => selection[category.key]);
  if (optional.length > 0 && granted.length === optional.length) return 'ACCEPT_ALL';
  const previouslyGranted = previous
    ? Object.entries(previous.c).some(
        ([key, [on]]) => on === 1 && !selection[key] && optional.some((c) => c.key === key),
      )
    : false;
  if (previouslyGranted) return 'WITHDRAW';
  return granted.length === 0 ? 'NECESSARY_ONLY' : 'CUSTOM';
};

/** "Session", "13 meseci", "Trajno": a registry entry's duration in plain Serbian. */
export const formatCookieDuration = (
  unit: TCookieDurationUnit,
  value: number | null | undefined,
): string => {
  if (unit === 'SESSION') return 'Do zatvaranja pregledača';
  if (unit === 'PERSISTENT') return 'Dok ga ne obrišete';
  const n = value ?? 0;
  const forms: Record<
    Exclude<TCookieDurationUnit, 'SESSION' | 'PERSISTENT'>,
    [string, string, string]
  > = {
    MINUTES: ['minut', 'minuta', 'minuta'],
    HOURS: ['sat', 'sata', 'sati'],
    DAYS: ['dan', 'dana', 'dana'],
    MONTHS: ['mesec', 'meseca', 'meseci'],
    YEARS: ['godina', 'godine', 'godina'],
  };
  const [one, few, many] = forms[unit];
  const lastTwo = n % 100;
  const last = n % 10;
  const word =
    last === 1 && lastTwo !== 11
      ? one
      : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)
        ? few
        : many;
  return `${n} ${word}`;
};
