# ADR 041 — Both snacks of a day share one list of dishes

- Status: Accepted
- Date: 2026-12-24
- Builds on: ADR 010 (selections), ADR 025 (rotating menu), ADR 038 (packages)

## Decision

- **One choice:** meal slots of the same kind share their dishes. Only the snacks have two slots, so
  a customer picks any two of the day's snacks ("Užine · biraš 2 od N") instead of one from each
  list. A partial package has one snack and picks one from the same list.
- **Stored as before:** the two snack slots stay in the menu, packages, selections and kitchen, so
  no migration is needed and published menus work unchanged. `MenuViewService` adds the other
  slot's dishes behind the slot's own.
- **Two different snacks:** the automatic choice avoids the dish of the other snack and prefers the
  slot's own list; it repeats a dish only when nothing else is suitable. A customer cannot choose
  the same dish twice; staff can.
- **Reading the menu:** `/public/menus` and `/me/menu` return one entry per kind of meal with
  `choose`, the number of dishes a day includes. `/public/menus` leaves out dishes whose recipe has
  no approved version. Changing a day (`/me/consumption-days/:id/options`) still lists every slot;
  clients join them with `mealChoices` from `@fitpack/contracts`.
- **Photo authors** are listed once, at the bottom of the website's weekly menu, not on the cards
  of the website or the apps.
