# ADR 025 — Menu rotation, combined meals and alternatives

- Status: Accepted (rework phase 3 of 4, after ADR 023–024)
- Date: 2026-11-29
- Changes: ADR 008 (menu cycles by date), ADR 009 (program filtering)

## Context

The product owner described how the kitchen plans meals:

- **Building a menu:** start with one day and add days. Each day has meal groups (breakfast,
  lunch, dinner, snacks). Recipes are dragged into a group, from a searchable list onto a day
  timeline.
- **Several recipes in one meal:** a meal may combine recipes, such as "pire sa piletinom" with
  "čorba sa jagnjetinom", or a snack of a banana and an apple.
- **Alternatives:** a group may offer alternatives the customer chooses between, such as
  "pomfrit i pljeskavica" instead of "pire sa piletinom".
- **One menu, repeated:** the kitchen cooks a few meals a day, and everyone eats from the same
  menu. A menu lasts N days (at least 1) and repeats: a 20-day plan runs again from day 1.
  The kitchen works weekends too.
- **Per kitchen:** the owner chose a menu per kitchen, not one menu for all.
- **Programs:** diet programs only pre-select a meal. Everyone can see and choose every meal.

Before this ADR, a menu cycle covered fixed calendar dates (at most 62 days), and one option
held exactly one recipe.

## Decision

### Rotation instead of dates

- `MenuCycle` gains `lengthDays`. `startDate` is set when the menu is published, and `endDate`
  is optional. `MenuDay` holds a `dayIndex` (1 … N) instead of a date.
- Rotation day k serves every date for which ((date − startDate) mod N) + 1 = k. The function is
  `calc/rotation.ts`, with unit tests.
- `menuDaysByDate()` resolves the menu for any date range and loads only the rotation days that
  range needs. The customer menu, calendar, defaults, staff selection, nutrition fit,
  pending-menu job (SQL) and launch checklist all read menus through it.
- **Publishing** takes `startDate` (today or later) and an optional `endDate`:
  - A menu that is still running ends the day before (`endDate` is set). The database guard
    allows a published menu to end earlier, never later or open again.
  - A menu that would start before an already published later menu is refused.
  - On days not yet locked, meals of the previous menu are released:
    - defaults go back to `PENDING_MENU` and are chosen again from the new menu (by the existing
      job);
    - meals the customer or staff chose become `ACTION_REQUIRED` with a message.

    Nothing is swapped silently. Locked days keep what the kitchen already planned.

- **Changing a published menu:** it stays frozen. "Napravi izmenu" copies it into a draft and
  moves each recipe to its current approved version. Publishing the copy with a new start date
  takes over from that date.
- **Migration** `20261210090000`: existing date cycles become rotations of the same length,
  start and end, so every date serves exactly what it did before. The guards are disabled
  during the data conversion only, then extended to option items.

### Combined meals

- `MenuOptionItem` (option → approved recipe version, ordered) replaces
  `MenuOption.recipeVersionId`. One option holds 1–4 recipes served together, and several
  options in a slot are alternatives. `MenuOption.name` is optional; by default the recipe names
  are joined with " + ".
- **Safety of a combined option:**
  - allergens are the union over its recipes (missing data on any recipe = missing);
  - excluded ingredients come from all its recipes;
  - holding time is the shortest validated one (any unvalidated = unvalidated).

  Portion sizes offered are those every recipe has, and nutrition is the sum.

- **Meal selections:** `MealSelection.component` (0 … 7) creates one row per recipe of the
  chosen option. Row 0 carries the customer's choice; rows 1… mirror it for the other
  recipes. `ScheduleService.writeSlot()` is the only writer: it creates, updates and removes
  component rows. Production, procurement, packing labels and traceability already work per
  selection row, so they need no change: two recipes mean two batches' portions and two
  containers. Customer and staff views read row 0 only.

### Programs

- A program no longer hides options: `NOT_IN_PROGRAM` is no longer raised.
- The default choice is the eligible free option tagged with the customer's program, then the
  next one by priority (`inProgram`).

### Admin builder (`menu-rotations`, `menu-builder`)

- **List:** rotation length, validity, today's rotation day and status. Create in a dialog;
  copy; delete drafts with a confirmation.
- **Builder:**
  - a recipe panel with search and meal-type filter;
  - a timeline of rotation days (dots per meal group, "+ Dan", copy day, remove day after a
    confirmation, "kitchen does not cook");
  - one rounded, colored box per meal group.
- **Drag and drop:**
  - a recipe dropped into a box becomes a new alternative;
  - a recipe dropped onto a meal is served together with it;
  - a meal dropped onto another box or day moves there.
- **Without a mouse:** click a recipe, then choose "Dodaj ovde" or "Služi uz ovo".
- **Other controls:** the order of alternatives sets the default (arrows). Option details
  (name, recipes, portion sizes, supplement, program tags) are edited in a dialog. The publish
  dialog shows the start date and the repetition. A pre-publication check lists errors and
  warnings.

## Consequences

- One menu can run indefinitely. Changes take effect from a chosen date without editing the
  past.
- Combined meals cost more material than the "worst single recipe per slot" used in price
  book margins (ADR 008). Pricing still uses the simpler estimate, so watch margins for
  menus with many combined meals.
- Delivery and operations reports count portions (rows), so a combined meal counts as two
  containers. Production capacity also counts portions, which matches the work in the
  kitchen.
- Not covered by an automated test yet: releasing customers' meals when a successor menu is
  published. It needs subscriptions in an isolated kitchen.
- Next (phase 4): weekdays only or every day, and delivery once a day or once every two days.
