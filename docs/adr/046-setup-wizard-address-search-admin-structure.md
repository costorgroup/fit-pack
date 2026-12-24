# ADR 046 — Setup wizard with sections, address search on the map, admin by topic

- Status: Accepted
- Date: 2026-12-24
- Builds on: ADR 005 (geography), ADR 016 (dashboard shell, onboarding), ADR 044 (delivery circles)

## Setup wizard

- **Sections and screens:** six sections, each with its own screens, on a fixed 400 px panel on the
  left; phones show the same list in a dialog. A finished part stays finished when the customer
  goes back, and its answers stay filled in.
- **A screen added by an answer** makes room for itself and slides in from the left; it leaves the
  same way. Without motion for customers who ask for that.
- **"Još opcija":** while a choice continues below the bottom bar, the last visible part fades and a
  button scrolls on.
- **Foods left out** are grouped by ingredient category (`category` in
  `/catalog/exclusion-tiles`), one group open at a time. Only a group's pictured foods are excluded
  by "Ne jedem ništa od ovoga".

## Address search

- A typed street and number moves the map; the customer still confirms the pin, and the pin decides
  coverage. How addresses are found: ADR 047.
- The map draws the zones in green and, where the price may be higher, yellow. No amount is named.

## Admin

- **Nine categories** in the rail, icons only, with the name in a tooltip. The panel beside it
  lists the pages of a category; one page is one topic.
- **Create** is a button beside the page title; creating and editing open in a dialog. Screens that
  are work in themselves (menu builder, recipe version, price list, batch board) stay pages.
