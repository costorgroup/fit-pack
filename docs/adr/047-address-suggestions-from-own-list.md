# ADR 047 — Address suggestions while typing, from our own list

- Status: Accepted
- Date: 2026-12-24
- Replaces: the "Address search" part of ADR 046 (outside search server, `GEOCODER_URL`)

## Decision

- **Suggestions while typing** on the website's delivery map, in the setup wizard and in the mobile
  app: 200 ms after the last key, from two letters, with "Tražimo adrese…" shown meanwhile. There is
  no search button; choosing a suggestion moves the map. A street without a number stays in the
  field, ready for the number.
- **Own list:** `pnpm db:addresses [city-slug]` downloads streets and house numbers of the delivery
  area from OpenStreetMap into `city_street` and `city_house_number` (migration
  `20261227090000_city_streets`). For Kragujevac about 2,200 streets and 50,000 numbers. Run it
  after the zones change and now and then for new streets; it replaces the list only when the
  download is complete.
- **Why not an outside service:** the public Nominatim server forbids searching while typing, and
  Photon did not find house numbers here. With our own list the typed address goes to nobody
  else and nothing has to be contracted for launch.
- **Matching:** Cyrillic or Latin, with or without diacritics, any words of the name in any order,
  "Petra I" and "Petra prvog". An unknown number leads to the street. The district shows only where
  several streets share a name.
- The pin still decides coverage and the customer can always move it.
- OpenStreetMap data is under ODbL: the credit on the maps stays.
