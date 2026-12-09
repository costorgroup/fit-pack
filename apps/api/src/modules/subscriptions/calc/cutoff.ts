import {
  addDays,
  isoWeekday,
  localTimeToInstant,
  type TLocalDate,
} from '../../../common/time/local-date.js';
import {
  groupDrops,
  weekdaysFor,
  type TDaysPerWeek,
  type TDeliveryMode,
} from '../../pricing/calc/schedule.js';

/**
 * Cutoff engine (spec §10.2, ADR 010). Cutoffs are per operation and computed from the
 * production anchor of a delivery — never a naive "date − 1 day" rule:
 *   lock date = anchor − leadDays, moved earlier past kitchen closures (holidays),
 *   cutoff    = lock date at the policy's local time (Europe/Belgrade, DST-aware).
 * For EVERY_TWO_DAYS the anchor of both days of a box is the first day.
 */

export type TCutoffOperation =
  | 'MEAL_SELECTION'
  | 'SKIP_DAY'
  | 'DELIVERY_WINDOW_CHANGE'
  | 'ADDRESS_CHANGE';

export type TCutoffPolicy = {
  id: string;
  operation: TCutoffOperation;
  deliveryMode: TDeliveryMode | null;
  leadDays: number;
  localMinute: number;
  effectiveFrom: Date;
};

/** Conservative fallbacks when a kitchen has no policy yet (ids mark the snapshot). */
export const DEFAULT_POLICIES: TCutoffPolicy[] = [
  {
    id: 'default-selection',
    operation: 'MEAL_SELECTION',
    deliveryMode: null,
    leadDays: 2,
    localMinute: 14 * 60,
    effectiveFrom: new Date(0),
  },
  {
    id: 'default-skip',
    operation: 'SKIP_DAY',
    deliveryMode: null,
    leadDays: 2,
    localMinute: 14 * 60,
    effectiveFrom: new Date(0),
  },
  {
    id: 'default-window',
    operation: 'DELIVERY_WINDOW_CHANGE',
    deliveryMode: null,
    leadDays: 1,
    localMinute: 12 * 60,
    effectiveFrom: new Date(0),
  },
  {
    id: 'default-address',
    operation: 'ADDRESS_CHANGE',
    deliveryMode: null,
    leadDays: 1,
    localMinute: 12 * 60,
    effectiveFrom: new Date(0),
  },
];

/** Latest effective policy; a mode-specific one beats a generic one; defaults as fallback. */
export const pickPolicy = (
  policies: readonly TCutoffPolicy[],
  operation: TCutoffOperation,
  mode: TDeliveryMode,
  at: Date,
): TCutoffPolicy => {
  const effective = policies
    .filter((p) => p.operation === operation && p.effectiveFrom <= at)
    .filter((p) => p.deliveryMode === null || p.deliveryMode === mode)
    .sort(
      (a, b) =>
        Number(b.deliveryMode !== null) - Number(a.deliveryMode !== null) ||
        b.effectiveFrom.getTime() - a.effectiveFrom.getTime(),
    );
  return effective[0] ?? DEFAULT_POLICIES.find((p) => p.operation === operation)!;
};

/** The production lock date: `leadDays` before the anchor, earlier while the kitchen is closed. */
export const lockDate = (
  anchor: TLocalDate,
  leadDays: number,
  closures: ReadonlySet<TLocalDate>,
): TLocalDate => {
  let date = addDays(anchor, -leadDays);
  for (let i = 0; closures.has(date) && i < 60; i += 1) date = addDays(date, -1);
  return date;
};

export const cutoffInstant = (
  anchor: TLocalDate,
  policy: Pick<TCutoffPolicy, 'leadDays' | 'localMinute'>,
  closures: ReadonlySet<TLocalDate>,
): Date => localTimeToInstant(lockDate(anchor, policy.leadDays, closures), policy.localMinute);

/** Consumption date → production anchor (first day of its delivery for two-day boxes). */
export const anchorsFor = (
  dates: readonly TLocalDate[],
  mode: TDeliveryMode,
): Map<TLocalDate, TLocalDate> => {
  const sorted = [...dates].sort();
  const anchors = new Map<TLocalDate, TLocalDate>();
  for (const drop of groupDrops(sorted, mode === 'EVERY_TWO_DAYS' ? mode : 'DAILY')) {
    for (const d of drop.consumptionDates) anchors.set(d, drop.consumptionDates[0]!);
  }
  return anchors;
};

export type TDayCutoffs = {
  selectionCutoffAt: Date;
  skipCutoffAt: Date;
  windowCutoffAt: Date;
  policyVersion: string;
};

export const dayCutoffs = (input: {
  date: TLocalDate;
  anchor: TLocalDate;
  mode: TDeliveryMode;
  policies: readonly TCutoffPolicy[];
  closures: ReadonlySet<TLocalDate>;
  at: Date;
}): TDayCutoffs => {
  const pick = (op: TCutoffOperation) => pickPolicy(input.policies, op, input.mode, input.at);
  const selection = pick('MEAL_SELECTION');
  const skip = pick('SKIP_DAY');
  const window = pick('DELIVERY_WINDOW_CHANGE');
  return {
    selectionCutoffAt: cutoffInstant(input.anchor, selection, input.closures),
    skipCutoffAt: cutoffInstant(input.anchor, skip, input.closures),
    windowCutoffAt: cutoffInstant(input.anchor, window, input.closures),
    policyVersion: [selection.id, skip.id, window.id].join(','),
  };
};

/**
 * Next `count` consumption dates on or after `from`: on the plan's weekdays, not on kitchen
 * closure days and not already taken by the subscription.
 */
export const nextConsumptionDates = (input: {
  from: TLocalDate;
  count: number;
  daysPerWeek: TDaysPerWeek;
  closures: ReadonlySet<TLocalDate>;
  taken?: ReadonlySet<TLocalDate>;
}): TLocalDate[] => {
  const weekdays = weekdaysFor(input.daysPerWeek);
  const dates: TLocalDate[] = [];
  let date = input.from;
  for (let i = 0; dates.length < input.count && i < 800; i += 1) {
    if (
      weekdays.includes(isoWeekday(date)) &&
      !input.closures.has(date) &&
      !input.taken?.has(date)
    ) {
      dates.push(date);
    }
    date = addDays(date, 1);
  }
  return dates;
};

/**
 * First consumption date whose selection cutoff is still at least `marginMs` ahead: the
 * quoted date when payment is quick, a later one if the cutoff passed meanwhile.
 */
export const firstSchedulableDate = (input: {
  candidate: TLocalDate;
  daysPerWeek: TDaysPerWeek;
  mode: TDeliveryMode;
  policies: readonly TCutoffPolicy[];
  closures: ReadonlySet<TLocalDate>;
  now: Date;
  marginMs?: number;
}): TLocalDate => {
  const policy = pickPolicy(input.policies, 'MEAL_SELECTION', input.mode, input.now);
  let [date] = nextConsumptionDates({
    from: input.candidate,
    count: 1,
    daysPerWeek: input.daysPerWeek,
    closures: input.closures,
  });
  for (let i = 0; i < 60; i += 1) {
    const cutoff = cutoffInstant(date!, policy, input.closures);
    if (cutoff.getTime() - input.now.getTime() >= (input.marginMs ?? 0)) return date!;
    [date] = nextConsumptionDates({
      from: addDays(date!, 1),
      count: 1,
      daysPerWeek: input.daysPerWeek,
      closures: input.closures,
    });
  }
  throw new Error('No schedulable consumption date within 60 days.');
};
