# ADR 042 — Named calorie sizes and one page for plans and prices

- Status: Accepted
- Date: 2026-12-24
- Builds on: ADR 038 (calorie levels), ADR 040 (price groups)

## Decision

- **Names:** the calorie levels are called FitLight (1300), FitSlim (1600), FitBalance (2000),
  FitPower (2600) and FitMax (3000). The name always stands with the calories
  ("FitBalance · 2000 kcal"): the number is what a customer compares, and one level has one name for
  both sexes, so the kitchen, orders and prices need not know the customer's sex. What a level does
  (losing, keeping or gaining weight) is said separately, because it depends on the person. Codes
  (`KCAL_2000`) are unchanged, so no migration is needed. The names live in `@fitpack/contracts`
  and are mirrored in the API's `calorie-levels.ts`.
- **Existing quotes and orders** keep the label they were made with.
- **One page:** `/meal-plans` ("Planovi i cene") shows plans with prices. `/pricing` showed the same
  and now redirects there, temporarily (307), so it can return without stale browser caches.
- **Package rows:** the page lists a one-day, a weekly and a three-week package, the longer ones
  without and with weekends. One checkbox below switches every price to the partial package. Each longer
  package shows the crossed-out price of the same number of one-day packages, the percentage and the
  amount saved; all three are computed from the published prices and rounded down. A row leads to sign-up
  with the choice filled in (ADR 043).
- **How it works** stays editable in admin: every numbered heading of the text becomes a step, and
  the five pictures follow the order of the steps. Pictures play once, when they come into view,
  and not at all with reduced motion.
