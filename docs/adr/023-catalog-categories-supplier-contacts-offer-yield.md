# ADR 023 — Catalog rework: categories, ingredient pictures, supplier contacts, per-offer yield

- Status: Accepted (rework phase 1 of 4)
- Date: 2026-11-28
- Supersedes: the food groups of ADR 017 (allergen review from ADR 017 stays)

## Context

The product owner asked to simplify how ingredients, suppliers, recipes, menus and programs
connect. For the catalog they want:

- suppliers with their company data, several contacts, and the ingredients they sell with a
  price per pack;
- one ingredient from several suppliers, each with its own price and its own edible yield;
- ingredients with their own picture (SVG) and a category;
- categories that staff can add, rename and delete;
- every create or edit in its own dialog, and every delete behind a confirmation dialog.

They asked whether food groups are still needed. Groups existed so that "I don't eat potatoes"
also covered potato ingredients added later. Under the new model a second potato supplier is a
new **offer**, not a new ingredient, so groups no longer add anything. The owner chose to remove
them.

## Decision

### Model

```text
IngredientCategory 1 ── * Ingredient 1 ── * SupplierIngredient (offer) * ── 1 Supplier 1 ── * SupplierContact
                                                    └── * SupplierPrice (append-only history)
```

- **`IngredientCategory`** is a table (name, description, sort order) instead of an enum. The
  migration turns the 11 former enum values into rows.
  - A category that still has ingredients can only be deleted together with a target category.
    The ingredients move there in the same transaction (`DELETE …?moveToId=`).
- **Ingredient picture:** `illustration` (built-in drawing) or `svgMarkup` (upload).
  - Uploads use the same validation as ADR 017, and the upload wins when both are set.
  - `showInOnboarding` and `onboardingSortOrder` make the ingredient a "Ne jedem ovo" tile.
  - Customers see the tiles through `GET /v1/catalog/exclusion-tiles`. A tap is an ordinary
    ingredient exclusion.
- **Food groups are removed** (`food_group`, `food_group_allergen`,
  `customer_excluded_food_group`, `ingredient.foodGroupId`). The migration:
  - copies each group's picture and position to its ingredients;
  - makes one tile per group that was shown (its first active ingredient by name);
  - turns every group exclusion into exclusions of all that group's ingredients, so nobody
    suddenly gets food they had left out.
- **Suppliers:**
  - new fields: registration number (MB), address, website and bank account;
  - contact name, e-mail and phone move to **`SupplierContact`**: any number of contacts, at most
    one primary (partial unique index);
  - the first contact becomes primary automatically, and deleting the primary contact promotes
    the next one.

### Edible yield per offer

- **`SupplierIngredient.edibleYield`** (0 < y ≤ 1, CHECK) overrides the ingredient default for
  that supplier's product.
- The yield of a recipe line is decided in this order:
  1. the recipe line's own override;
  2. the chosen offer's yield;
  3. the ingredient default.

  `lineYield()` applies this rule for both costing and purchasing requirements, so they cannot
  disagree.

- **Offer choice** (ADR 007, refined):
  - the preferred offer wins;
  - otherwise the lowest cost per **edible** unit, `unitCost ÷ yield`, wins. Cheaper chicken
    with more trim can be the more expensive choice.
- Admin shows per kg and per edible kg, plus which offer costing uses ("U trošku").

### Deleting without losing history

| What               | Deleted when                                         | Otherwise                                                                   |
| ------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------- |
| Ingredient         | no offers, lots, requisitions, orders or recipe rows | **refused** while a non-retired recipe uses it; else archived (`deletedAt`) |
| Supplier           | no prices, lots, purchase orders, packaging prices   | archived (`deletedAt`, inactive, offers archived)                           |
| Offer              | no prices and never ordered                          | archived (prices are append-only evidence, ADR 007)                         |
| Contact / category | always (category: after moving its ingredients)      | —                                                                           |

Archived rows are hidden from lists, pickers, costing and onboarding. The API answers
`{ outcome: 'DELETED' | 'ARCHIVED' }`. An offer's pack size can be edited until the offer
appears on a requisition or purchase order. After that, a new offer is needed.

### Admin UX

- **Shared components:**
  - `ConfirmDialog` (alertdialog: cancel is focused first, errors stay in the dialog);
  - `PictureField` (library or SVG upload with a live tile preview).
- **Kategorije namirnica** replaces Grupe namirnica in the Katalog navigation.
- **Namirnice:**
  - the list shows each ingredient's picture;
  - create and edit happen in one dialog with "Osnovno" and "Slika" tabs;
  - allergens and nutrition are edited in dialogs, and the page shows read-only summaries.
- **Dobavljači:**
  - company data, contacts and offers are each edited in their own dialog;
  - a new price goes through "Nova cena", which also shows the price history.

## Consequences

- Staff manage categories without code changes, and nothing is lost when one is removed.
- Recipe costs follow real usable yield per supplier. Existing offers have no yield of their
  own, so their costs do not change.
- Group-level suggested allergens are gone. Allergen review stays explicit per ingredient
  (ADR 017), and nothing is ever guessed from a name.
- A pre-migration JSON copy of the removed rows was written to `.local/backups/` in development.

## Next (agreed with the product owner, same rework)

2. Recipe builder: several ingredients and ordered steps. A fruit snack is simply a recipe
   whose only ingredient is the fruit.
3. Menu per kitchen as a **rotation of N days (≥ 1) that repeats**. Each meal slot gets options
   that may combine several recipes, plus alternatives the customer can choose between. The
   builder has a day timeline, a recipe search and drag-and-drop into slot boxes. Diet programs
   become a tag that pre-selects an alternative.
4. Subscriptions: weekdays only, or every day. Delivery once a day or once every two days, and
   the per-meal delivery mode goes away.
