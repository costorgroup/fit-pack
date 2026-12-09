# ADR 027 — Splitting customers between drivers, route map and delivery confirmations

- Status: Accepted
- Date: 2026-11-29
- Changes: ADR 012 (routes and dispatch), ADR 015 (window-aware routing and live ETAs)

## Context

The product owner described the driver's work:

- A driver sees the orders assigned to them and picks them up at the kitchen.
- The route is the shortest one, and the driver sees it on a map.
- Each address gets "Dostavljeno" or "Nije dostavljeno", both confirmed twice. A failed delivery
  needs a reason and may have a comment.
- The admin can move a customer to another driver.
- Customers are split so that drivers drive as little as possible. With two drivers and two
  groups of three nearby addresses, each driver gets one group. When the admin moves one customer
  (4 + 2), both routes are recalculated.
- Each driver has an indicator of average delivery and driving time.

Before this ADR, the role "Vozač" could already scan boxes, deliver, fail with a reason and
collect cash on delivery. Routes were ordered per window, but:

- planning cut the tour into consecutive chunks of at most "max stops", with no driver assigned;
- a customer could not move between routes;
- the map was a schematic without streets;
- "Predato" had no confirmation;
- there were no driver indicators.

Two related defects also surfaced:

- the role "Dispečer" could not list kitchens (`catalog.read`), so it could not use the Rute
  screen at all;
- drivers were not tied to the kitchen's city, so a Kraljevo driver was offered, and accepted,
  for a Kragujevac route.

## Decision

### Splitting between drivers (`calc/assignment.ts`)

- `POST /v1/admin/routes/plan` takes `driverUserIds` (optional, up to 30). Every driver must be
  an active driver of the kitchen's city; otherwise the request gets 422.
- Each wave (window, or overlapping windows) is split with `splitBetweenDrivers`:
  1. The number of routes is the larger of the number of drivers and ⌈stops / max stops⌉, and
     never more than the number of stops.
  2. **Cluster first.** Seeds are chosen farthest first: the stop farthest from the kitchen, then
     each next stop farthest from the seeds chosen so far. Stops are assigned to the nearest seed
     with a capacity of max stops; stops with the clearest preference ("regret") go first. Up to
     10 rounds move each seed to its group's medoid and regroup.
  3. **Improve.** Single stops move to another route while the total time of all routes drops.
     Route time is departure to last stop plus 20 × late minutes, using cheapest insertion and
     `simulate`.
  4. **Order.** Each route is ordered with the existing window-aware `orderStops`.
- Routes are given out busiest first, to drivers with the largest default vehicle first. The
  driver's default vehicle is set when it is active, refrigerated and large enough; otherwise the
  dispatcher chooses one. Routes beyond the chosen drivers stay without a driver.

### Moving a customer (`POST /v1/admin/delivery-stops/{id}/move`)

- A stop moves to another `PLANNED` route of the same kitchen and day.
- Both routes are locked in a fixed order. The move is refused when a box of the stop is already
  scanned into the van, or when the target vehicle lacks room.
- The stop takes the target route's window. Both routes are re-ordered with `orderStops`, and a
  route left without stops is cancelled. The move is audited as `delivery.move_stop`.

### Map

- `IMapProvider.path()` returns the line through kitchen and stops:
  - OSRM follows streets (`/route/v1/driving`, GeoJSON);
  - the development and fallback adapters draw straight lines and say so.
- Endpoints: `GET /v1/admin/routes/{id}/path` (`delivery.assign`) and
  `GET /v1/driver/routes/{id}/path` (own routes only).
- Admin component `route-live-map` uses Leaflet with `NEXT_PUBLIC_MAP_TILE_URL`. It shows K for
  the kitchen, numbered stops (orange = next, grey = done, red = failed) and the line. The
  caption says whether the line follows streets.
- `RouteDto.navigationUrl` is a Google Maps directions link through the next ≤ 10 stops still to
  visit ("Navigacija kroz celu rutu"). Each stop keeps its own link.

### Confirmations (driver screen)

- "Dostavljeno" opens "Da li ste sigurni da je dostavljeno?", listing the address, customers and
  meal count. Only "Da, predato" sends it.
- "Nije dostavljeno" opens a dialog with the reason (required) and a comment (optional). "Dalje"
  leads to a second confirmation that repeats the reason and comment. Cancelling it goes back to
  the first dialog. The same two steps apply to a missing or damaged box before departure.
- `ConfirmDialog` gains `confirmVariant` (`primary` for positive final actions; deletes stay
  `danger`).

### Driver indicators (`calc/driver-stats.ts`)

The indicators cover the last 30 days of routes the driver started, and come from the driver's
own taps:

- Ø minutes per handled stop (start to finish of the route);
- Ø driving to an address (from the previous handover, or the start);
- Ø time at the address (arrive to handover);
- % delivered on time, deliveries and failures.

Gaps over 3 hours are ignored as breaks or forgotten taps. A route tapped through in under a
minute (demo data, tests, catch-up) counts for outcomes, not times.

Where they are shown:

- drivers list (`DriverDto.stats`): the "Vozači i gotovina" table, planning checkboxes and the
  assignment select;
- the driver's own screen (`DriverTodayDto.stats`): "Moj prosek".

### Access and city scoping

- `GET /v1/admin/kitchens` is open to every staff session. Kitchen names and safety status are
  not sensitive, and every staff screen picks a kitchen.
- A kitchen's drivers list shows drivers of its city and driver accounts not yet activated
  anywhere; activation sets the city.
- Assigning a route refuses a driver or vehicle of another city.

## Consequences

- With OSRM configured, the map follows streets and travel times are real. Without it, lines and
  times are straight-line estimates. The screen says which one is used.
- The split is a heuristic, not an exact optimum. For one kitchen's daily volume (tens of stops
  per wave) it runs in milliseconds and keeps neighbourhoods together.
- Navigation opens Google Maps, which accepts at most 10 stops per link. A longer route gets a
  link to the next 10, and the link refreshes as stops are done.
- Moving a customer after loading is not possible: the boxes are in a specific van. The
  dispatcher must handle it as a failed delivery and a reattempt instead.
- Indicators start at zero for new drivers ("još nema dostava u poslednjih 30 dana").
- Tests:
  - unit: assignment (neighbourhood split, max stops, beats chunked tour) and indicators;
  - integration: split, other-city and inactive drivers refused, move to 3 + 1, emptied route
    cancelled, path, stats;
  - the screens were checked in the browser; the driver flows used mocked responses, with nothing
    written.
- Not covered by an automated end-to-end test yet: the driver's confirmations in the browser.
  They need a seeded in-progress route for a driver who can sign in.
