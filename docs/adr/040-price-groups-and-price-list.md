# ADR 040 — Two price groups of diets, the first real price list, Kragujevac only

- Status: Accepted
- Date: 2026-12-24
- Builds on: ADR 008 (pricing), ADR 038 (packages), ADR 039 (menu)

## Decision

- **Price groups:** a diet is `STANDARD` (Raznovrsno, Vegansko, Vegetarijansko) or `PLUS`
  (Visokoproteinsko, Riblje, Keto). A package price belongs to a group. A book without a `PLUS`
  price charges the standard one, so older books and plans keep working. The group of a diet is
  edited in "Paketi i programi".
- **Prices** are per day with meals (`apps/api/prisma/menu/price-list.ts`), times the number of
  days; weekends and the delivery mode do not change the price per day. `pnpm db:prices` publishes
  them. Example, 2000 kcal, one week: 3000 RSD standard, 3300 RSD plus; three weeks about 5 %
  less, the test day about 10 % more, a partial package about 70 % of the full day.
- **Cost of a meal is the average** of the meals on the menu for the group, no longer the dearest
  recipe: customers rotate through the menu, and the dearest one overstated every plan.
- **City:** only Kragujevac is active. Kraljevo is switched off, not deleted.

## Consequences

- All 480 prices cover their costs: a contribution of 26–44 % before overhead. The costs of work,
  energy, delivery and overhead are estimates for about 40 customers a day; with 20 customers
  little is left. Replace them in "Troškovi i marže".
- A customer who always picks the dearest meals costs more than the average.
