# ADR 007 — Decimal precision, unit normalization, yield model and cost snapshots

- Status: Accepted (Phase 2)
- Date: 2026-11-25

## Context

Phase 2 introduces ingredients, supplier prices, packaging and versioned recipes. Costs and
nutrition must be exact, explainable, reproducible later and never silently rewritten (spec
§7.2–7.3, §7.10, §8.2, §9.3, ADR list item 4). Money is RSD; no floating-point arithmetic.

## Decision

### Numbers

- All quantities and money use PostgreSQL `numeric` and `decimal.js` in the API. JavaScript
  `number` is never used for money, quantities or nutrient amounts in calculations.
- Column scales: quantities `numeric(14,4)`; supplier/packaging prices `numeric(14,2)` (RSD,
  para precision, per purchasable pack, **excluding VAT**, with the VAT rate stored alongside);
  derived unit costs and line amounts in snapshots `numeric(18,6)`; nutrient amounts
  `numeric(12,4)`; factors (yield, multipliers) `numeric(8,4)`.
- Calculations run at full precision. Rounding happens once, at presentation/snapshot totals:
  money to 2 decimals (para), `ROUND_HALF_UP`; nutrients to 1 decimal (energy to whole kcal).
- The API transports decimals as strings (`"12.5000"`); clients format with `sr-RS`.

### Units

- Each ingredient has one canonical unit: `G` (mass), `ML` (volume) or `PIECE` (count).
- Input units `G, KG, ML, L, PIECE` are always stored as entered (quantity + unit) and
  normalized on read: `KG→G ×1000`, `L→ML ×1000`.
- Crossing dimensions needs a measured, ingredient-specific factor and is otherwise refused
  (`UNIT_CONVERSION_UNAVAILABLE`): mass↔volume via `densityGPerMl`; count↔mass via
  `pieceWeightG`. Grams are never converted to millilitres by assumption.

### Yield model

- A recipe line states the **edible raw quantity** the cook uses (e.g. 150 g trimmed
  chicken). Trim/peel loss is the line's `edibleYield` (0 < y ≤ 1; ingredient default,
  line override): `purchasedQty = edibleQty / edibleYield`. Cost uses purchased quantity.
- Nutrition uses edible quantities (raw nutrient data). Cooking changes weight, not nutrient
  totals: `RecipeVersion.yieldFactor = cooked weight / edible raw weight` gives the finished
  batch weight used for "per 100 g" and for sub-recipe cost per gram. Nutrient retention
  factors are out of scope until reliable data exists; results are labelled as estimates.
- A version makes `plannedServingCount` standard servings. A portion tier (`STANDARD`,
  `LARGE`) has a multiplier of one standard serving and its own packaging.
- Sub-recipes (sauces, grain bases) are referenced by **approved** version and quantity in
  grams of the finished sub-recipe. Cycles are rejected when the line is saved.

### Cost formula (spec §8.2, material layer only)

```text
unitCost(ingredient)   = effectivePackPrice / packQty normalized to the canonical unit
lineCost               = (edibleQty / edibleYield) normalized × unitCost
subRecipeLineCost      = grams × (subBatchMaterialCost / subFinishedBatchGrams)
batchFoodCost          = Σ lineCost
portionFoodCost        = batchFoodCost / plannedServingCount × portionMultiplier
portionMaterialCost    = portionFoodCost + Σ packaging(qty × effective unit price)
```

- Effective supplier price at a date: the **preferred** supplier offer's price whose
  `[validFrom, validTo)` contains the date; without a preferred offer, the lowest unit cost
  among active offers. The chosen offer and price id are recorded per line.
- Labor, energy, fulfillment and overhead layers come with pricing (Phase 3) and
  `OverheadCostRule`; Phase 2 reports **material cost** and labels it that way, so nothing
  is double-counted later.

### Versions and snapshots (source of truth)

- `DRAFT → IN_REVIEW → APPROVED → RETIRED`. Only drafts are editable; editing an approved
  recipe creates a new draft version. Approving a version retires the previously approved one.
- Approval requires both `recipes.approve` and `allergens.review`, an explicit checklist
  (allergens, nutrition, packaging, food safety reviewed), at least one ingredient and
  portion, packaging on every portion, and a computable cost.
- On approval the server writes immutable **snapshots** per portion: cost (with per-line
  breakdown, price ids and the `asOf` date), nutrition (with source/completeness warnings)
  and allergens. Future orders reference the approved version + snapshots.
- Live analysis (`/analysis`, `/cost`) recomputes with today's prices, so cost dashboards
  follow supplier changes without touching historical snapshots.
- Database triggers enforce it: child rows of non-draft versions cannot change, and snapshot
  tables are append-only.

### Allergens

- 14 regulated allergens are seeded with a `regulatoryRef`; the list must be reviewed
  against the current Serbian rulebook before launch.
- Ingredient relations: `CONTAINS`, `MAY_CONTAIN`, `CROSS_CONTACT_RISK`, with evidence.
  A recipe's allergens are the union over all ingredients and sub-recipes; `CONTAINS` wins
  over weaker relations. The kitchen cross-contact matrix and customer eligibility checks
  arrive with menus in Phase 3; Phase 2 records customer allergens and exclusions only.

## Consequences

- Every new cost-bearing feature reuses `catalog/calc` (pure functions, unit-tested).
- Missing density/piece weight or missing prices surface as explicit errors or warnings,
  never as zero.
- Snapshot tables grow append-only; that is intended for audit and backtesting.
