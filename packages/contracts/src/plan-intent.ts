import { CALORIE_TIERS, tierKcal, type TCalorieTier, type TLevelSex } from './calorie-levels';

/** What a visitor picked on the website's price page; it only prefills the sign-up questions. */
export type TPlanIntent = {
  programId: string | null;
  sex: TLevelSex | null;
  tier: TCalorieTier | null;
  kind: 'FULL_DAY' | 'PARTIAL' | null;
  /** Days with meals: 1, 5, 7, 15 or 21; together with the weekends this names one length. */
  mealDays: number | null;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const planIntentQuery = (intent: TPlanIntent): string => {
  // Every value is a plain token (id, number or word), so nothing needs escaping.
  const pairs: [string, string | number | null][] = [
    ['ishrana', intent.programId],
    ['pol', intent.sex && (intent.sex === 'MALE' ? 'm' : 'z')],
    ['kcal', intent.tier && tierKcal(intent.tier)],
    ['paket', intent.kind && (intent.kind === 'PARTIAL' ? 'parcijalni' : 'celodnevni')],
    ['dana', intent.mealDays],
  ];
  return pairs.flatMap(([key, value]) => (value ? [`${key}=${value}`] : [])).join('&');
};

/** Reads the link; anything unknown is dropped. `null` when the link carries no choice. */
export const parsePlanIntent = (query: {
  get: (key: string) => string | null;
}): TPlanIntent | null => {
  const program = query.get('ishrana');
  const sex = query.get('pol');
  const kind = query.get('paket');
  const days = Number(query.get('dana'));
  const intent: TPlanIntent = {
    programId: program && UUID.test(program) ? program : null,
    sex: sex === 'm' ? 'MALE' : sex === 'z' ? 'FEMALE' : null,
    tier: CALORIE_TIERS.find((t) => String(tierKcal(t)) === query.get('kcal')) ?? null,
    kind: kind === 'parcijalni' ? 'PARTIAL' : kind === 'celodnevni' ? 'FULL_DAY' : null,
    mealDays: Number.isInteger(days) && days > 0 && days <= 31 ? days : null,
  };
  return Object.values(intent).some((v) => v !== null) ? intent : null;
};
