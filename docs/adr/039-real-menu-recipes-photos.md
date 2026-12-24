# ADR 039 — The real menu: 91 recipes for six diets, market prices of ingredients, meal photos

- Status: Accepted (menu); the sale prices are a separate proposal awaiting the product owner
- Date: 2026-12-23
- Builds on: ADR 024 (recipes), ADR 025 (rotating menu), ADR 038 (diets and calorie packages)
- Replaces: the DEMO recipes and the DEMO menu of the seed

## Context

The product owner asked to replace the demo menu with a real one: all diets covered, attractive
dishes, at least two choices per meal and day (for the mixed diet: fish or chicken), similar
calories within a kind of meal, a picture for each meal, and ingredient prices from Serbian shops.

## Decision

- **Data in the repository** (`apps/api/prisma/menu`): ingredients with nutrition, allergens,
  price and source; recipes in grams per base serving. `pnpm db:menu` installs them and can run
  again: existing recipes stay, changed prices become new price rows.
- **Diets come from the ingredients**, never typed by hand (`programsOf`): vegan is plants only,
  vegetarian has no meat or fish, the main meals of the fish diet contain fish, keto and
  high-protein follow the share of energy.
- **Calories:** every recipe has all calorie portions of ADR 038, so all breakfasts of a package
  have the same energy, and so do lunches, dinners and snacks.
- **Rotation:** 14 days that repeat. Each slot of each day offers every diet at least two meals,
  at least one of which may be delivered two days ahead; the mixed diet always chooses between
  fish and meat at lunch and dinner. A test checks this.
- **Prices of ingredients:** the public price list of Metro Kragujevac (17 December 2026); what
  Metro does not have comes from Cenoteka or web shops. Stored without VAT, with the source.
- **Photos:** `Recipe.photoFile` and `photoCredit`; the files are in `apps/api/assets/meals` and
  the API serves them at `/media/meals`. Only freely licensed pictures from Wikimedia Commons,
  with the author and licence shown. They illustrate the kind of dish until the kitchen takes its
  own; restaurant pictures are not copied.
- **The demo menu goes out of use, not out of history.** The database locks published menus and
  approved recipes, so demo recipes are retired, the demo menu ends where the new one starts and
  demo ingredients are hidden. A customer's excluded demo ingredient is carried over to its
  replacement. The seed does not bring the demo recipes back.

## Before selling

- Allergens and nutrition are typical values, not the suppliers' declarations.
- Holding times (36 or 60 hours) are proposals; the HACCP review must confirm them.
- The new menu uses eggs, soy, sesame, peanuts, molluscs, mustard, celery and sulphites, which the
  kitchens used to list as absent. They are now "not controlled" until the kitchen says otherwise.
- All of these stay on the launch-readiness list. No recipe has been test-cooked.
