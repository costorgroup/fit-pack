import { type TDec, ZERO } from '../../catalog/calc/decimal.js';
import type { TLocalDate } from '../../../common/time/local-date.js';

export type TLotStock = {
  lotId: string;
  /** Physical on hand minus active reservations, canonical units. */
  available: TDec;
  /** Last day the lot may be used; null = no expiry recorded (used last). */
  expiryDate: TLocalDate | null;
  receivedAt: Date;
};

export type TAllocation = { lotId: string; quantity: TDec };

/**
 * First-expired-first-out allocation (spec §12.3). Lots that expire before the day of use
 * are never allocated; equal expiry falls back to the oldest receipt.
 */
export const allocateFefo = (
  lots: readonly TLotStock[],
  needed: TDec,
  useDate: TLocalDate,
): { allocations: TAllocation[]; shortage: TDec } => {
  const usable = lots
    .filter((l) => l.available.gt(0) && (l.expiryDate === null || l.expiryDate >= useDate))
    .sort(
      (a, b) =>
        (a.expiryDate ?? '9999-12-31').localeCompare(b.expiryDate ?? '9999-12-31') ||
        a.receivedAt.getTime() - b.receivedAt.getTime(),
    );
  const allocations: TAllocation[] = [];
  let remaining = needed;
  for (const lot of usable) {
    if (remaining.lte(0)) break;
    const take = lot.available.lt(remaining) ? lot.available : remaining;
    allocations.push({ lotId: lot.lotId, quantity: take });
    remaining = remaining.minus(take);
  }
  return { allocations, shortage: remaining.gt(0) ? remaining : ZERO };
};

/**
 * How much of a dated demand the current stock covers (requisitions, spec §12.2): each day's
 * demand is allocated FEFO from lots still valid on that day, earliest day first. A lot that
 * expires mid-period still covers the days before its expiry; nothing is counted twice.
 */
export const coverByDate = (
  lots: readonly TLotStock[],
  demand: ReadonlyMap<TLocalDate, TDec>,
): { covered: TDec; uncovered: TDec } => {
  const state = lots.map((l) => ({ ...l }));
  let covered = ZERO;
  let uncovered = ZERO;
  for (const date of [...demand.keys()].sort()) {
    const { allocations, shortage } = allocateFefo(state, demand.get(date)!, date);
    for (const a of allocations) {
      const lot = state.find((l) => l.lotId === a.lotId)!;
      lot.available = lot.available.minus(a.quantity);
      covered = covered.plus(a.quantity);
    }
    uncovered = uncovered.plus(shortage);
  }
  return { covered, uncovered };
};
