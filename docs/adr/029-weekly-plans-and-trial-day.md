# ADR 029 — Plans of 7 or 21 days, and a one-day trial

- Status: Accepted
- Date: 2026-11-29
- Changed by: ADR 038 (the trial is called "Test dan" and the lengths are shown in three groups)
- Changes: ADR 008 (durations as fixed meal days), ADR 026 (5 or 7 days a week)

## Context

The product owner compared prepaid "credits" with fixed plans and chose plans:

- **Plans:** 7 days or 21 days, each with meals on weekdays only or every day.
- **Trial:** a one-day trial without a subscription.
- **Prices:** customers must know that prices may change for the next period.

Credits were rejected for now. The open questions were expiry, unearned revenue and old prices
used much later.

Before this ADR, a duration was a fixed number of meal days: a 2-day trial and 5, 10 or 20 days.
A "10-day" plan meant 10 days with meals, whatever the days a week.

## Decision

- **Weekly durations.** `PlanDuration.weeks` (1–8, nullable) marks a plan that covers whole
  weeks.
  - Meal days = weeks × days per week (`calc/duration.ts` → `mealDays`):
    - "7 dana" = 5 or 7 days with meals;
    - "21 dan" = 15 or 21.
  - `consumptionDays` of a weekly plan is weeks × 7; the server sets it, and a CHECK keeps the
    two in step.
  - A duration without weeks keeps its fixed meal days, e.g. "Probni dan" = 1.
- **What uses meal days.** Quotes, margin checks in the price book, plan options (each price
  cell now carries `mealDays`) and the website price list all use `mealDays`. Quotes keep
  storing the meal days they sold, so activation, entitlements and payment rules are unchanged.
- **Offer (migration `20261212090000`):**
  - added: `TRIAL1` "Probni dan" (1 day, trial), `W1` "7 dana" (1 week) and `W3` "21 dan" (3
    weeks);
  - deactivated: `TRIAL2`, `D5`, `D10` and `D20`. Existing quotes, orders and subscriptions keep
    them and run to their end.
- **Trial once.** The trial is refused (`TRIAL_ALREADY_USED`, 422) when an order with a trial
  plan, awaiting payment or confirmed, exists:
  - for the same customer, or
  - for the same address: same city, street, house number and apartment, ignoring case. This
    covers another account and a household member at the same address.

  The wizard's package step refuses it already. Checkout re-validates the quote, so a race is
  refused too.

- **Price notice.** The duration step, the quote summary (web and mobile) and the website price
  list state:
  - "Cena važi za ovaj period. Sledeći period plaća se po ceni važećoj u trenutku obnove";
  - for the trial: it is paid once and not renewed.
- **Admin:**
  - "Trajanja" offers "U nedeljama" (weeks; the hint shows 5×/7× meal days) or "Fiksan broj
    dana";
  - a duration that has prices cannot change its weeks or days.
- **Demo seed:**
  - a city whose open price book lacks a duration on offer gets a successor book, "… — DEMO
    cenovnik (7 i 21 dan)", starting now. Prices are at or above the margin floor, and zone
    surcharges are copied;
  - a fresh database gets one book with the new durations only.

## Consequences

- With weekdays only, a 21-day plan has 15 days with meals and is priced for 15. Prices per day
  stay comparable across plans.
- **Renewal is not automatic yet.** It needs card-on-file billing from the acquirer (see the
  bank questions). Until then the next period is a new order at the price valid then. A renewal
  reminder (planned: 3 days before the end and before the cutoff) is the next step.
- Skipped days still move to the end of the period, as before.
- Admins must publish real prices for "Probni dan", "7 dana" and "21 dan" before launch. The
  demo prices are placeholders.
- Tests:
  - unit: `mealDays`;
  - integration: 5/7/15 meal days, the weekend in a 7-day plan, plan options, and the trial once
    per customer and per address (other spelling of the street);
  - e2e: onboarding with "21 dan" (15 days, 45 meals) and the price notice.
