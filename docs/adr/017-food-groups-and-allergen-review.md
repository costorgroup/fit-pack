# ADR 017 — Food groups and allergen review

- Status: Accepted; food groups superseded by ADR 023 (allergen review stays)
- Date: 2026-11-26

## Context

The onboarding picture tiles ("Ne jedem krompir") were a curated list in the app, matched against
ingredient names, and an exclusion was saved per ingredient. So a potato ingredient added later
was not excluded for customers who had already left potatoes out. Admins could not add or
re-picture tiles.

Separately, an ingredient with no allergens entered looked exactly like one reviewed and found
allergen-free. A new "Majonez" without its allergen section filled in would make every recipe
using it show no eggs, and the recipe could still be approved.

## Decision

### Food groups

- **`FoodGroup`** (admin: Katalog → Grupe namirnica):
  - customer-facing name;
  - picture: a built-in illustration, or an uploaded SVG;
  - sort order, "show in onboarding", active;
  - suggested allergens (`FoodGroupAllergen`).
- **`Ingredient.foodGroupId`** is optional and is set on the ingredient form.
- **Exclusions are saved per group** (`CustomerExcludedFoodGroup`). Meal eligibility treats every
  ingredient of an excluded group as excluded, including ingredients added later. Ingredient-level
  exclusions (from search) still work.
- **Onboarding shows a group only if** it is active, shown, and used by at least one active
  ingredient (`GET /v1/catalog/food-groups`).
- **Reference data:** migration `20261203090000` creates 44 starting groups with pictures and
  suggested allergens (eggs, milk, fish, nuts, celery, gluten for oats, bread and pasta). It links
  existing ingredients by name with ASCII patterns: `%` stands in for č/ć/š/ž/đ, because a
  database may store those letters as several bytes. The demo seed links its own ingredients.
- **Uploaded SVGs** are refused (not stripped) if they contain:
  - scripts, event handlers, `foreignObject`, embedded or linked images, `DOCTYPE`/`ENTITY`;
  - external `href`/`url()`;
  - no `viewBox`, or more than 50 KB.

  The cleaned markup is stored in the database; there is no file storage yet. Clients render it
  as `<img src="data:…">`, never as HTML. Built-in drawings live in `@fitpack/ui-web` (shared by
  admin and the customer app).

### Allergen review

- **`Ingredient.allergensReviewedAt` / `allergensReviewedById`** are set whenever staff save the
  allergen list.
- **An empty list needs `confirmNone: true`.** The admin button reads "Potvrdi: namirnica nema
  alergena".
- **Recipe analysis** lists unreviewed ingredients across sub-recipes (`allergens.unreviewed`).
  Approval is refused with `ALLERGENS_UNREVIEWED` while any remain.
- **Existing data:** the migration marks ingredients that already have saved allergen rows as
  reviewed. Everything else stays unreviewed until someone confirms it (the honest state). The
  demo seed marks its ingredients reviewed, because their allergen lists are declared on
  purpose.
- **Admin:**
  - allergen picker as picture tiles: tap several, then choose _Sadrži_ / _Može sadržati_ /
    _Rizik unakrsnog kontakta_ for each;
  - "Nije provereno" badge, and a filter in Namirnice;
  - a warning in recipe analysis;
  - a pre-fill from the group's suggested allergens (staff still confirm).
- **Allergens are never guessed from ingredient names** ("Majonez" contains eggs, "Pesto"
  contains nuts).

### Also fixed

- Audit entries for ingredient edits failed on decimal values (every ingredient edit returned
  500). The audit serializer now stores values with `toJSON` (decimals) as their JSON form.

## Consequences

- Staff can add a tile ("Majonez") in admin without a code change, with their own picture.
- Exclusions survive new ingredients.
- A recipe can no longer be approved on unchecked allergen data.
- Not done:
  - groups are web-only; the native app keeps its own onboarding;
  - no bulk "link by name" tool in admin (the migration did the first pass).
