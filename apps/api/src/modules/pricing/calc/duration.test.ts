import { describe, expect, it } from 'vitest';
import { mealDays } from './duration.js';

describe('mealDays (ADR 029)', () => {
  it('follows 5 or 7 days a week for weekly plans', () => {
    expect(mealDays({ weeks: 1, consumptionDays: 7 }, 5)).toBe(5);
    expect(mealDays({ weeks: 1, consumptionDays: 7 }, 7)).toBe(7);
    expect(mealDays({ weeks: 3, consumptionDays: 21 }, 5)).toBe(15);
    expect(mealDays({ weeks: 3, consumptionDays: 21 }, 7)).toBe(21);
  });

  it('keeps fixed days for the trial and earlier plans', () => {
    expect(mealDays({ weeks: null, consumptionDays: 1 }, 5)).toBe(1);
    expect(mealDays({ weeks: null, consumptionDays: 10 }, 7)).toBe(10);
  });
});
