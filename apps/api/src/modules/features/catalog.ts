/**
 * Technical features an administrator can switch on or off (ADR 033). The key is stored in
 * `feature_switch`; a missing row means `defaultEnabled`. New switches are added here only, and
 * the admin page lists them automatically.
 */
export const FEATURE_SWITCHES = {
  'accounts.registration': {
    label: 'Otvaranje naloga',
    description:
      'Novi kupci mogu da naprave nalog na sajtu, u aplikaciji i na telefonu. Kada je isključeno, ' +
      'postojeći nalozi i dalje rade, a zaposlene i dalje dodaje administrator.',
    defaultEnabled: true,
  },
} as const satisfies Record<
  string,
  { label: string; description: string; defaultEnabled: boolean }
>;

export type TFeatureKey = keyof typeof FEATURE_SWITCHES;

export const FEATURE_KEYS = Object.keys(FEATURE_SWITCHES) as TFeatureKey[];

export const isFeatureKey = (key: string): key is TFeatureKey =>
  Object.hasOwn(FEATURE_SWITCHES, key);
