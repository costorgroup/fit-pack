/**
 * Meal days of a plan (ADR 029). A weekly plan (7 or 21 days) covers whole weeks, so its meal
 * days follow the customer's choice: weekdays only (5 a week) or every day (7). A plan without
 * weeks (the one-day trial, earlier fixed-day plans) always has its fixed number of days.
 */
export const mealDays = (
  duration: { weeks: number | null; consumptionDays: number },
  daysPerWeek: number,
): number => (duration.weeks ? duration.weeks * daysPerWeek : duration.consumptionDays);
