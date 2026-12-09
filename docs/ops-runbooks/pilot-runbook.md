# Pilot runbook (15–30 customers, Kragujevac)

The integration test `apps/api/test/pilot.int.test.ts` simulates this day end to end with 16
customers (card and cash, lunch and three-meal plans, allergies, 15 addresses, two vans) and the
exceptional cases below. Run it before each pilot week: `pnpm --filter @fitpack/api
test:integration -- pilot`.

## Before the pilot

- Readiness page has **no blockers** for the pilot scope (or written acceptance of the ones
  remaining, e.g. sandbox payment if the pilot is invite-only and unpaid).
- Menus published two weeks ahead; supplier prices current; opening stock counted.
- Staff accounts per role with two-factor sign-in; drivers activated; vans with limits.

## Daily rhythm

| When               | Who               | Where                                                                       |
| ------------------ | ----------------- | --------------------------------------------------------------------------- |
| Cutoff (D−2 14:00) | system            | days lock automatically; reminders go out the day before                    |
| Morning D−1        | kitchen manager   | Proizvodnja: preview the dispatch day, resolve blockers, lock               |
| Morning D−1        | procurement       | Trebovanje: generate, approve, send POs; receive goods into lots            |
| Afternoon D        | kitchen           | Smena: issue, cook, record checks, approve, pack; Pakovanje: scan every box |
| Afternoon D        | dispatcher        | Dostave → Pripremi pošiljke; Rute → plan, assign driver and van             |
| Window D           | drivers           | Današnja ruta: scan meals into the van, temperature, stops, cash, handover  |
| Evening D          | drivers / finance | Predaja gotovine; Vozači i gotovina → reconcile                             |
| Next morning       | finance           | Plaćanja i usaglašavanje: no blockers; Fiskalizacija: no failed receipts    |
| Weekly             | owner             | Analitika: compare with the previous week; Spremnost: re-check              |

## Exceptional cases (practised in the simulation)

- **Allergen added after lock** → meal in safety review blocks the production lock; staff
  decide (skip the day for the customer — it moves to the end — or choose a safe meal).
- **Customer not at home** → failed stop; reattempt within use-by, otherwise discard and
  compensate with a refund or credit (reason required).
- **Customer cannot pay cash** → failed stop `PAYMENT_REFUSED`; the order stays unpaid; reattempt
  or cancel with the customer.
- **Fiscal provider outage** → receipts retry; staff retry after the outage.
- **Warm van** → the route cannot start; change van.

## Success criteria for the pilot

On-time ≥ 95 % of boxes, zero allergen incidents, zero unreconciled cash after 24 h, zero
unissued receipts after 24 h, every complaint answered within one business day.
