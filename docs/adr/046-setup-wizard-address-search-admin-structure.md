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

- `GET /public/address-search?city&query` finds a typed street and number inside the bounding box
  of the city's active zones. The customer still confirms the pin; coverage is decided by the pin,
  never by the search.
- **Server side**, behind a small adapter for Nominatim-compatible servers: one request a second,
  answers cached in memory for a day, 20 searches a minute per visitor. No search while typing,
  which the public server forbids. The typed address is not logged.
- **Configuration:** `GEOCODER_URL`. Development uses the public OpenStreetMap server. Everywhere
  else the search answers 503 until a server is set, and the map works by hand. Before launch
  choose a contracted or own server (as for the map tiles), and name it in the privacy policy: it
  receives the typed address.
- The map draws the zones in green and, where the price may be higher, yellow. No amount is named.

## Admin

- **Nine categories** in the rail, icons only, with the name in a tooltip. The panel beside it
  lists the pages of a category; one page is one topic.
- **Create** is a button beside the page title; creating and editing open in a dialog. Screens that
  are work in themselves (menu builder, recipe version, price list, batch board) stay pages.
