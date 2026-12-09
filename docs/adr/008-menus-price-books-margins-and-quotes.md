# ADR 008 — Menus, price books, margin guardrails and quotes

- Status: Accepted (Phase 3)
- Date: 2026-11-25

## Context

Phase 3 adds what customers buy and what it costs: menu cycles, packages, durations,
delivery modes and windows, effective-dated prices with profitability checks, and a quote that
web and mobile must show identically (spec §7.4, §8, §10.1, §11, §17.2; ADR list item 12).

## Decision

### Publishing workflow and history

| Object                     | Editable while | Published state                                              | Enforced by                    |
| -------------------------- | -------------- | ------------------------------------------------------------ | ------------------------------ |
| Menu cycle (days, options) | `DRAFT`        | `PUBLISHED` → `ARCHIVED`; content frozen                     | triggers `fp_menu_*_guard`     |
| Menu option                | draft cycle    | must reference an **approved** recipe version at insert      | trigger `menu_option_recipe_…` |
| Price book (+ prices)      | `DRAFT`        | `PUBLISHED`; only `effectiveTo` can be set once (succession) | triggers `fp_price_book_*`     |
| Cost assumptions           | never          | append-only, effective-dated per kitchen                     | trigger `fp_append_only`       |
| Recipe kitchen validation  | never          | revoked (`revokedAt`) and replaced, never edited             | trigger + partial unique index |
| Quote                      | never          | append-only evidence (inputs, lines, schedule, warnings)     | trigger `fp_append_only`       |

- Publishing a menu checks, under a per-kitchen advisory lock: no overlap with another
  published cycle, approved versions only, an allergen snapshot and a validated holding time
  in that kitchen for every option. Fewer than two options per slot is a warning.
- A city has at most one open-ended published price book (partial unique index). Publishing a
  successor at instant _t_ (never in the past) closes the predecessor at _t_ in the same
  transaction, so books never overlap and history is never rewritten.
- Published menus keep pointing at the recipe version that was approved when they were
  published, even if a newer version is approved later.

### Packages, durations and delivery modes are data

- `PackageTemplate` + `PackageSlot` (meal slots × quantity), `PlanDuration` (consumption days,
  not calendar days) and `DietProgram` (style filter, not a medical claim).
- Per service area: `DeliveryModeSetting` (enabled, minimum validated holding hours, order lead
  time, customer texts), `DeliveryPeriod` (which meal slots travel together; several for
  `MULTIPLE_DAILY`, one otherwise) and `DeliveryWindowTemplate` (60–240 min, usually 120;
  weekdays; delivered on the consumption day or the evening before; planned stop capacity).
- A combination is offered only if a published price exists for it and its mode is enabled
  with windows. Capacity reservation of windows arrives with checkout (Phase 4).

### Schedule and drop counting (quote estimate)

- Days per week: 5 = Mon–Fri, 6 = Mon–Sat, 7 = every day. First consumption date = first
  scheduled day whose local start is ≥ now + `orderLeadHours`, pushed further if the first
  evening-before window would already have passed. Exact cutoffs come from the cutoff engine
  (Phase 4) and are not invented here.
- Drops: `DAILY` one per consumption day; `MULTIPLE_DAILY` one per day and period carrying a
  package meal; `EVERY_TWO_DAYS` pairs a day with the next scheduled day only when it is the
  following calendar day (Fri + Mon never share a box).

### Cost layers and margins (spec §8.2)

```text
material   = Σ slots (qty × worst-case approved recipe material cost for the slot category
             and portion tier, from live recipe analysis at today's supplier prices) × days
waste      = material × waste %
preparation= meals × (labour + energy)          packing  = meals × packing
delivery   = drops × cost per drop               payment  = gross × fee %
net        = gross ÷ (1 + VAT)                    contribution = net − all of the above
overhead   = meals × allocated overhead           operating margin = contribution − overhead
```

- Each layer appears exactly once (labour is not also in overhead). Missing recipe costs or
  assumptions yield `COST_UNKNOWN`, never zero.
- The minimum gross that keeps the minimum contribution margin is solved exactly:
  `g ≥ V₀ / ((1 − m) / (1 + v) − p)`, rounded up to para.
- Publishing a book with any `BELOW_MIN`, `LOSS` or `COST_UNKNOWN` price requires the
  `pricing.override_margin` permission **and** a reason; the full margin evaluation is stored
  on the book (`publishEvaluation`). Nobody can publish a loss-making price unknowingly.
- The worst-case recipe is a deliberate simplification until menu-mix forecasts exist.
- The price book uses the cost assumptions of the city's primary kitchen; multi-kitchen cities
  will need per-kitchen evaluation.

### Quote

- `POST /v1/quotes` (and `POST /v1/me/onboarding/quote` from the saved draft) computes on the
  server only: package gross price + zone surcharge × drops − promotion; VAT split so that
  net + VAT = total exactly. Web and mobile call the same endpoint, so amounts are identical.
- Promotions never silently cross the margin floor: the discount is capped and the quote says
  so (`PROMO_CAPPED_BY_MARGIN`); with unknown costs no promotional discount is given.
- The quote stores its inputs, lines, schedule, warnings and **blockers** (unverified email,
  kitchen not approved, allergen profile not serviceable or under review). Blockers do not hide
  the price; they prevent checkout (Phase 4) and the review step from completing.
- Quotes expire after two hours; `POST /v1/quotes/:id/validate` re-runs the calculation and
  reports price, schedule or safety changes.

## Consequences

- Price changes always go through a new draft book; customers' quotes keep the old amounts.
- Redemption counting and "first order only" promotions need orders (Phase 4).
- The bulk scenario planner (spec §8.3) and actual-vs-estimated cost reports wait for
  procurement data (Phases 5 and 7).
