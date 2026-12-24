# ADR 038 — Diet programs, calorie packages by sex and goal, partial package, five plan lengths

- Status: Accepted
- Date: 2026-12-23
- Builds on: ADR 018 (nutrition profile), ADR 025 (rotating menu), ADR 026 (5/7 days), ADR 029
  (7/21-day plans, trial day)
- Replaces: portion sizes "Standardna / Velika", packages Ručak / Duo / Trio, the "no program"
  choice and the package recommendation of ADR 018

## Context

The product owner asked for:

- a kind of diet chosen at the start: varied, high-protein, fish and seafood, vegan, vegetarian,
  keto;
- packages by calories: 1600, 2000, 2600, 3000 kcal for men and 1300, 1600, 2000, 2600 kcal for
  women, with protein, carbohydrates and fat, and which of them suit the person, which are for
  losing and which for gaining weight;
- a price that follows the package size and the length of the plan;
- five lengths in three groups: a test day; one week without or with the weekend; three weeks
  without or with the weekend;
- a partial package: two of breakfast, lunch and dinner, and one snack.

## Decision

### Diet programs

| Code       | Name             | Protein / carbs / fat | Strict |
| ---------- | ---------------- | --------------------- | ------ |
| BALANCED   | Raznovrsno       | 25 / 45 / 30 %        | no     |
| PROTEIN    | Visokoproteinsko | 35 / 35 / 30 %        | no     |
| FISH       | Riblje           | 30 / 40 / 30 %        | yes    |
| VEGAN      | Vegansko         | 20 / 50 / 30 %        | yes    |
| VEGETARIAN | Vegetarijansko   | 20 / 50 / 30 %        | yes    |
| KETO       | Keto             | 25 / 5 / 70 %         | yes    |

- **Strict** (`DietProgram.isStrict`): a default meal never comes from outside the program. When a
  day has none, the slot asks the customer to choose (`ACTION_REQUIRED`). Other programs fall back
  to any safe meal. The customer may always pick any safe meal.
- The macro split is a plan (it must add up to 100, also in the database) and is edited in
  "Paketi i programi". Each meal shows its own values.
- Everyone has a program; the first one (Raznovrsno) is preselected.

### Calorie levels are portion sizes

- `PortionTier` gains `KCAL_1300 … KCAL_3000`. A level N sizes a meal as its share of a day of
  N kcal: breakfast 25 %, lunch 30 %, dinner 25 %, each snack 10 %.
- A recipe's multiplier is `level × share / kcal of the standard serving`. The recipe editor
  computes all five ("Porcije po kalorijama").
- Production, procurement, packing and prices already work per portion size, so they did not need
  a new concept. `STANDARD` stays the recipe's base serving; `STANDARD` and `LARGE` stay valid for
  plans already sold, and are no longer on sale.

### Which level suits whom

Compared with the maintenance energy from height, weight, age, activity and training (ADR 018):

- below −8 %: for losing weight; above +8 %: for gaining; between: for keeping it;
- **recommended:** the level closest to the target among those of the person's sex that match the
  goal and are within ±30 %; otherwise the closest advised one;
- **not advised:** below the resting need or the safe minimum, or any deficit in pregnancy, while
  breastfeeding or when underweight. The customer sees a warning.

Without body data the app shows "obično za …" for an average adult. Without a stated sex the
customer switches between the two lists; that choice is not stored.

### Packages and lengths

- `PackageKind`: `FULL_DAY` (Celodnevni paket) or `PARTIAL`. The three partial packages
  (`PART_BL`, `PART_BD`, `PART_LD`) appear as one, "Parcijalni paket", where the customer picks two
  meals. The meals are as big as in a full day of the level, so the total is lower (2000 kcal →
  1300, 1200 or 1300 kcal), and the app says so.
- Days per week moved from the meals step to the length step. The groups are "Test obrok",
  "Nedeljna pretplata" (5 or 7 days) and "Tronedeljna pretplata" (15 or 21 days).
- A price exists per package, level, length, delivery mode and days per week: 240 for four
  packages. "Popuni cene" in a draft price book computes them from meal costs, a target margin and
  a discount for plans of three weeks or longer, never below the minimum margin.

### Existing data

- Old packages are archived. Quotes, orders and subscriptions keep pointing at them.
- Unfinished setups, and finished ones without an order, return to the package choice.
- A plan of the old kind cannot be renewed in one click (its size is not sold): the customer is
  sent to choose a new package.

## Consequences

- Before real sales every recipe needs calorie portions with checked packaging, every program
  needs meals in every slot, and prices must be set: demo prices are placeholders.
- A combined meal (several recipes, ADR 025) gives each recipe its full share, so it has more
  energy than the level plans. Size such combinations by hand.
- Margins use the most expensive approved recipe per slot, so one expensive dish (salmon in the
  demo) raises the minimum price of every package.
- The cash-on-delivery limit (15,000 RSD by default) is below the price of a weekly full-day
  package at every level in the demo; such customers pay another way unless the limit is raised.
- Calories and macros are estimates, not medical advice.
