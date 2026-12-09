# ADR 024 — Recipe builder

- Status: Accepted (rework phase 2 of 4, after ADR 023)
- Date: 2026-11-28

## Context

The product owner wants to build a recipe by adding several ingredients and describing the
preparation in steps. Every create or edit should happen in its own dialog, and every delete
should be confirmed (ADR 023). A fruit snack is an ordinary recipe whose only ingredient is the
fruit (e.g. "Banana", 1 piece); there is no special mode for it.

The old version page was one large form with a "Sačuvaj nacrt" button. Unsaved local edits,
a stale analysis and a separate save step made adding a line slow and easy to lose.

## Decision

### Builder interaction

- The draft page lists ingredients, steps, batch data and portions **read-only**. Each section
  has its own dialogs:
  - **Namirnica:**
    - one searchable list with pictures, with tabs for ingredients and approved sub-recipes;
    - edible quantity for the whole batch;
    - the unit, offered only where a conversion exists (ADR 007);
    - an optional yield override, stage and an "optional" flag;
    - "Dodaj i sledeću" keeps the dialog open for the next ingredient.
  - **Korak:**
    - the instruction;
    - optional duration, temperature and control point;
    - "Dodaj i sledeći";
    - reordering with up/down buttons.
  - **Tura, priprema i čuvanje:** servings per batch, cooking yield, times, storage,
    reheating and notes.
  - **Porcija:** multiplier, finished weight and packaging. The large portion is added in a
    dialog and removed after a confirmation.
- **Every dialog saves immediately.** The client applies the change to a copy of the saved
  draft and sends the whole draft (`PUT /v1/admin/recipe-versions/:id`, unchanged). The server
  still validates the whole draft, so nothing can bypass the existing rules. There is no
  "dirty" state, and cost, nutrition and allergens always match what is saved.
- **Workflow:** approve (checklist and note), return to draft (reason) and retire (reason,
  destructive) each open a dialog. Submit and "new version" stay as single buttons.

### Recipe data and deletes

- **`Recipe.illustration` / `svgMarkup`:** a picture per recipe, validated like ingredient
  pictures (`pictureFields`). It shows on the list, the builder and the sub-recipe picker, and
  later on menu cards (phase 3).
- **`PATCH /v1/admin/recipes/:id`:** name, meal type, description and picture. These are not
  versioned and do not affect costs.
- **`DELETE /v1/admin/recipes/:id`:** only while every version is a draft. Anything that was
  submitted or approved is history (snapshots, menus, orders) and is retired instead (409).
- **`DELETE /v1/admin/recipe-versions/:id`:** discards a draft only when another version
  remains. The existing database trigger already refuses to delete non-draft versions.
- Recipe lines now carry the ingredient's or sub-recipe's picture and the ingredient's default
  yield. Sub-recipe options carry meal type and picture.

## Consequences

- One recipe is built entirely through dialogs, and the catalog e2e test covers it end to end:
  recipe, batch, ingredient from search, packaging, step, cost and approval.
- Many small saves create more audit entries, each with the full draft. That is acceptable
  for drafts.
- Next (phase 3): a repeating N-day menu per kitchen, with a drag-and-drop builder. Recipe
  pictures become the cards that staff drag into meal slots.
