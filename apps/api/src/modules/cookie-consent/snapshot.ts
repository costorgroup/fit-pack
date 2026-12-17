/**
 * Cookie consent configuration snapshots (ADR 037). Pure functions: build the snapshot that a
 * revision freezes, compare two snapshots to find material changes, and derive the public
 * configuration one application shows.
 */

export const NECESSARY = 'necessary';
/** Mirrors COOKIE_APPLICATIONS / CONSENT_APPLICATIONS in @fitpack/contracts. */
export const COOKIE_APPLICATIONS = ['WEBSITE', 'APP', 'ADMIN', 'API', 'MOBILE'] as const;
export const CONSENT_APPLICATIONS = ['WEBSITE', 'APP', 'ADMIN', 'MOBILE'] as const;
export type TConsentApplication = (typeof CONSENT_APPLICATIONS)[number];
/** Cookies set by the API host are used by the browser apps that call it. */
const API_USERS: readonly TConsentApplication[] = ['WEBSITE', 'APP', 'ADMIN'];

/**
 * Integration adapters that exist in code (browser/native). Registry entries may only name one
 * of these; anything else could never be enforced. FitPack ships no optional integration yet.
 */
export const KNOWN_INTEGRATION_KEYS: readonly string[] = [];

export type TSnapshotDefinition = {
  id: string;
  name: string;
  label: string;
  provider: string;
  party: 'FIRST_PARTY' | 'THIRD_PARTY';
  technology: string;
  purpose: string;
  integrationKey: string | null;
  privacyPolicyUrl: string | null;
  domain: string | null;
  path: string | null;
  durationUnit: string;
  durationValue: number | null;
  applications: string[];
};

export type TSnapshotCategory = {
  key: string;
  label: string;
  description: string;
  required: boolean;
  sortOrder: number;
  definitions: TSnapshotDefinition[];
};

export type TSnapshot = { categories: TSnapshotCategory[] };
export type TCategoryVersions = Record<string, number>;

type TCategoryRow = {
  id: string;
  key: string;
  label: string;
  description: string;
  required: boolean;
  sortOrder: number;
  status: string;
};
export type TDefinitionRow = Omit<TSnapshotDefinition, 'party' | 'technology' | 'durationUnit'> & {
  categoryId: string;
  party: string;
  technology: string;
  durationUnit: string;
  archivedAt: Date | null;
};

/** A registry row in its frozen (snapshot) form. */
export const toSnapshotDefinition = (d: TDefinitionRow): TSnapshotDefinition => ({
  id: d.id,
  name: d.name,
  label: d.label,
  provider: d.provider,
  party: d.party as TSnapshotDefinition['party'],
  technology: d.technology,
  purpose: d.purpose,
  integrationKey: d.integrationKey,
  privacyPolicyUrl: d.privacyPolicyUrl,
  domain: d.domain,
  path: d.path,
  durationUnit: d.durationUnit,
  durationValue: d.durationValue,
  applications: [...d.applications].sort(),
});

/** The working set (active categories, non-archived entries) in display order. */
export const buildSnapshot = (
  categories: readonly TCategoryRow[],
  definitions: readonly TDefinitionRow[],
): TSnapshot => ({
  categories: categories
    .filter((c) => c.status === 'ACTIVE')
    .sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key))
    .map((c) => ({
      key: c.key,
      label: c.label,
      description: c.description,
      required: c.required,
      sortOrder: c.sortOrder,
      definitions: definitions
        .filter((d) => d.categoryId === c.id && !d.archivedAt)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(toSnapshotDefinition),
    })),
});

/** Fields whose change alters what is processed (asks people again). */
const MATERIAL_FIELDS = [
  'provider',
  'party',
  'technology',
  'integrationKey',
  'domain',
  'durationUnit',
  'durationValue',
] as const satisfies readonly (keyof TSnapshotDefinition)[];
const TEXT_FIELDS = ['label', 'purpose', 'name', 'privacyPolicyUrl', 'path'] as const;

export type TChange = {
  categoryKey: string;
  kind:
    | 'CATEGORY_ADDED'
    | 'CATEGORY_REMOVED'
    | 'CATEGORY_TEXT'
    | 'ENTRY_ADDED'
    | 'ENTRY_REMOVED'
    | 'ENTRY_CHANGED'
    | 'ENTRY_TEXT';
  /** Changes what is processed for an optional category: consent is asked again. */
  material: boolean;
  description: string;
};

/** What changed between the published and the working snapshot. */
export const diffSnapshots = (previous: TSnapshot | null, next: TSnapshot): TChange[] => {
  const changes: TChange[] = [];
  const before = new Map((previous?.categories ?? []).map((c) => [c.key, c]));
  const after = new Map(next.categories.map((c) => [c.key, c]));
  const prevDefs = new Map(
    (previous?.categories ?? []).flatMap((c) =>
      c.definitions.map((d) => [d.id, { d, key: c.key }]),
    ),
  );
  for (const category of next.categories) {
    const optional = !category.required;
    const old = before.get(category.key);
    if (!old) {
      changes.push({
        categoryKey: category.key,
        kind: 'CATEGORY_ADDED',
        material: false,
        description: `Nova kategorija „${category.label}”`,
      });
    } else if (old.label !== category.label || old.description !== category.description) {
      changes.push({
        categoryKey: category.key,
        kind: 'CATEGORY_TEXT',
        material: false,
        description: `Izmenjen naziv ili opis kategorije „${category.label}”`,
      });
    }
    for (const definition of category.definitions) {
      const prev = prevDefs.get(definition.id);
      if (!prev || prev.key !== category.key) {
        changes.push({
          categoryKey: category.key,
          kind: 'ENTRY_ADDED',
          material: optional,
          description: `Dodato: ${definition.name} (${definition.provider})`,
        });
        continue;
      }
      const materialFields = MATERIAL_FIELDS.filter(
        (field) => prev.d[field] !== definition[field],
      ) as string[];
      const newApps = definition.applications.filter((a) => !prev.d.applications.includes(a));
      if (newApps.length > 0) materialFields.push('applications');
      if (materialFields.length > 0) {
        changes.push({
          categoryKey: category.key,
          kind: 'ENTRY_CHANGED',
          material: optional,
          description: `Izmenjeno: ${definition.name} (${materialFields.join(', ')})`,
        });
      } else if (
        TEXT_FIELDS.some((field) => prev.d[field] !== definition[field]) ||
        prev.d.applications.length !== definition.applications.length
      ) {
        changes.push({
          categoryKey: category.key,
          kind: 'ENTRY_TEXT',
          material: false,
          description: `Izmenjen opis: ${definition.name}`,
        });
      }
    }
  }
  for (const [key, old] of before) {
    const current = after.get(key);
    if (!current) {
      changes.push({
        categoryKey: key,
        kind: 'CATEGORY_REMOVED',
        material: false,
        description: `Uklonjena kategorija „${old.label}”`,
      });
    }
    for (const definition of old.definitions) {
      const stillThere = current?.definitions.some((d) => d.id === definition.id);
      const moved = next.categories.some(
        (c) => c.key !== key && c.definitions.some((d) => d.id === definition.id),
      );
      if (!stillThere && !moved) {
        changes.push({
          categoryKey: key,
          kind: 'ENTRY_REMOVED',
          material: false,
          description: `Uklonjeno: ${definition.name}`,
        });
      }
    }
  }
  return changes;
};

/** Consent versions after publishing: material categories rise by one, new ones start at 1. */
export const nextCategoryVersions = (
  previous: TCategoryVersions,
  next: TSnapshot,
  materialKeys: readonly string[],
): TCategoryVersions =>
  Object.fromEntries(
    next.categories.map((c) => {
      const old = previous[c.key];
      if (c.required) return [c.key, 1];
      if (old === undefined) return [c.key, 1];
      return [c.key, materialKeys.includes(c.key) ? old + 1 : old];
    }),
  );

const usedBy = (definition: TSnapshotDefinition, app: TConsentApplication) =>
  definition.applications.includes(app) ||
  (definition.applications.includes('API') && API_USERS.includes(app));

export type TPublicCategory = {
  key: string;
  label: string;
  description: string;
  required: boolean;
  version: number;
  definitions: TSnapshotDefinition[];
};

/**
 * What one application shows: the necessary category always, and an optional category only
 * when at least one of its entries is used there (unused purposes are never offered).
 */
export const configurationFor = (
  snapshot: TSnapshot,
  versions: TCategoryVersions,
  app: TConsentApplication,
): TPublicCategory[] =>
  snapshot.categories
    .map((c) => ({
      key: c.key,
      label: c.label,
      description: c.description,
      required: c.required,
      version: versions[c.key] ?? 1,
      definitions: c.definitions.filter((d) => usedBy(d, app)),
    }))
    .filter((c) => c.required || c.definitions.length > 0);
