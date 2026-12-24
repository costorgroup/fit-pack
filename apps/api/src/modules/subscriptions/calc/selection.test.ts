import { describe, expect, it } from 'vitest';
import {
  decideDefault,
  NO_PROGRAM_OPTION,
  NO_SAFE_OPTION,
  selectionRefusal,
  type TCandidate,
} from './selection.js';

const c = (over: Partial<TCandidate>): TCandidate => ({
  optionId: 'o',
  recipeVersionIds: ['r'],
  inProgram: false,
  defaultPriority: 10,
  portionTiers: ['STANDARD'],
  priceSupplement: '0.00',
  status: 'ELIGIBLE',
  ...over,
});

describe('default selection', () => {
  it('never leaves a strict program on its own, but a flexible one may (ADR 038)', () => {
    const input = { menuPublished: true, tier: 'STANDARD', candidates: [c({ optionId: 'meat' })] };
    expect(decideDefault({ ...input, strictProgram: true })).toEqual({
      status: 'ACTION_REQUIRED',
      reason: NO_PROGRAM_OPTION,
    });
    expect(decideDefault({ ...input, strictProgram: false }).status).toBe('SELECTED');
    expect(
      decideDefault({
        ...input,
        strictProgram: true,
        candidates: [...input.candidates, c({ optionId: 'vegan', inProgram: true })],
      }),
    ).toMatchObject({ status: 'SELECTED', optionId: 'vegan' });
  });

  it('gives a second snack that differs from the first, its own list first (ADR 041)', () => {
    const input = { menuPublished: true, tier: 'STANDARD' };
    const same = c({ optionId: 'same', taken: true, inProgram: true });
    const shared = c({ optionId: 'shared', own: false, defaultPriority: 1 });
    expect(
      decideDefault({ ...input, candidates: [same, shared, c({ optionId: 'mine', own: true })] }),
    ).toMatchObject({ optionId: 'mine' });
    expect(decideDefault({ ...input, candidates: [same, shared] })).toMatchObject({
      optionId: 'shared',
    });
    // The only safe dish is repeated rather than leaving the customer without a snack.
    expect(decideDefault({ ...input, candidates: [same] })).toMatchObject({ optionId: 'same' });
    expect(selectionRefusal(same, 'STANDARD')?.code).toBe('VALIDATION_FAILED');
  });

  it('waits for an unpublished menu', () => {
    expect(decideDefault({ menuPublished: false, candidates: [], tier: 'STANDARD' }).status).toBe(
      'PENDING_MENU',
    );
  });

  it('picks the highest-priority eligible free option in the right portion', () => {
    const decision = decideDefault({
      menuPublished: true,
      tier: 'LARGE',
      candidates: [
        c({ optionId: 'a', defaultPriority: 1, portionTiers: ['STANDARD'] }),
        c({
          optionId: 'b',
          defaultPriority: 2,
          portionTiers: ['STANDARD', 'LARGE'],
          priceSupplement: '150.00',
        }),
        c({
          optionId: 'c',
          defaultPriority: 3,
          portionTiers: ['STANDARD', 'LARGE'],
          status: 'NOT_ELIGIBLE',
        }),
        c({
          optionId: 'd',
          defaultPriority: 9,
          portionTiers: ['LARGE'],
          recipeVersionIds: ['rd', 'soup'],
        }),
      ],
    });
    expect(decision).toEqual({
      status: 'SELECTED',
      optionId: 'd',
      recipeVersionIds: ['rd', 'soup'],
    });
  });

  it("prefers the option tagged with the customer's program, then priority", () => {
    const decision = decideDefault({
      menuPublished: true,
      tier: 'STANDARD',
      candidates: [
        c({ optionId: 'first', defaultPriority: 1 }),
        c({ optionId: 'veggie', defaultPriority: 5, inProgram: true }),
        c({ optionId: 'unsafe', defaultPriority: 0, inProgram: true, status: 'NOT_ELIGIBLE' }),
      ],
    });
    expect(decision).toMatchObject({ status: 'SELECTED', optionId: 'veggie' });
  });

  it('never guesses: no safe option means action required', () => {
    const decision = decideDefault({
      menuPublished: true,
      tier: 'STANDARD',
      candidates: [c({ status: 'NOT_ELIGIBLE' }), c({ status: 'EXCLUDED_PREFERENCE' })],
    });
    expect(decision).toEqual({ status: 'ACTION_REQUIRED', reason: NO_SAFE_OPTION });
  });
});

describe('customer choice', () => {
  it('blocks safety and delivery-horizon problems but not preferences', () => {
    expect(selectionRefusal(c({ status: 'NOT_ELIGIBLE' }), 'STANDARD')?.code).toBe(
      'ALLERGEN_RESTRICTION',
    );
    expect(selectionRefusal(c({ status: 'REQUIRES_MANUAL_REVIEW' }), 'STANDARD')?.code).toBe(
      'ALLERGEN_RESTRICTION',
    );
    expect(selectionRefusal(c({ status: 'MODE_INCOMPATIBLE' }), 'STANDARD')?.code).toBe(
      'UNSAFE_DELIVERY_HORIZON',
    );
    expect(selectionRefusal(c({ status: 'EXCLUDED_PREFERENCE' }), 'STANDARD')).toBeNull();
    expect(selectionRefusal(c({ status: 'NOT_IN_PROGRAM' }), 'STANDARD')).toBeNull();
    expect(selectionRefusal(c({}), 'LARGE')?.code).toBe('VALIDATION_FAILED');
  });
});
