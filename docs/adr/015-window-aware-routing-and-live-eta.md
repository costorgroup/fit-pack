# ADR 015 — Window-aware routing, live ETAs and the OSRM adapter

- Status: Accepted (Phase 8, routing & ETA)
- Date: 2026-11-26

## Context

ADR 012 planned one route per two-hour window and ordered stops by cheapest insertion over a
straight-line estimate. Estimates were made once, at planning time, and never updated. Phase 8
asked for four things:

- fewer vans for overlapping windows;
- estimates that follow the courier;
- reordering the remaining stops when the day changes;
- a real travel-time source.

No commercial map contract exists. OSRM is open-source (BSD) and runs on the operator's own
server with OpenStreetMap data, so a real adapter can exist without a contract and without
making up a provider.

## Decision

### Window-aware ordering

- `orderStops` (in `calc/routing.ts`) scores an order by **minutes from departure until the
  last stop is done**, which counts driving, service and waiting. Each minute late is weighted
  ×20. The order is built by cheapest insertion under that score, then improved by moving one
  stop at a time while that helps.
- **Planning a route:** departure is chosen so that the first stop is reached as its window
  opens.
- **Re-planning a running route:** the remaining stops are ordered from the courier's current
  position and time.
- **Combined windows (opt-in).** "Spoji preklapajuće termine" groups overlapping windows into
  one wave (for example 18–20 with 19–21). The route window becomes their union. Boxes at the
  same address but in different windows are separate stops.
  - The optimizer may serve an early-window customer late in their window when that avoids
    idling. The promise is the accepted window, and the plan stays inside it.

### Live ETAs

- `refreshLive(route)` re-estimates every stop not yet visited.
  - Starting point: the stop the courier is at (after service time), otherwise the last
    finished stop at the moment it finished, or the kitchen at departure.
  - The first arrival is never before now, because the courier is still on the way.
- Results are stored as `DeliveryStop.liveEtaAt` / `liveLate` and
  `DeliveryRoute.etaUpdatedAt` / `liveEtaSource` / `projectedEndAt`. The planned `etaAt` and
  `windowBreach` are kept unchanged as the plan that on-time reporting compares against.
- **When it runs:** after the driver starts the route, arrives at a stop, delivers or reports a
  failed stop, and every 3 minutes for running routes (`RouteEtaJob`, `JOBS_ENABLED`).
  - The travel matrix is fetched outside any transaction, and the results are written under a
    route row lock.
  - A failed estimate never blocks a driver action.
- **Re-optimisation.** `POST /admin/routes/:id/reoptimize` (`delivery.assign`) and
  `POST /driver/routes/:id/reoptimize` (only the assigned driver):
  - finished stops, and the stop the courier is at, keep their place;
  - the change is refused if the route changed in the meantime;
  - it is audited with the order before and after.
  - It is never automatic, so the driver is not surprised by a new order.

### What people see

- **Dispatcher (Rute):** the planned estimate, a live estimate per stop with a "kasni" badge,
  when estimates were last updated and from which source, a projected finish time, a "N kasni
  uživo" badge, and "Preračunaj redosled". The page refreshes every minute while a route runs.
- **Alert center:** "Rute koje kasne (procena uživo)".
- **Driver:** "stižete oko HH:MM", a warning when an estimate is past its window, the projected
  finish, and "Preračunaj redosled preostalih".
- **Customer** (Dostave, web and mobile, refreshed every minute while on the road):
  - an arrival range around the live estimate. It is ±10 minutes with road times or ±15 with
    the estimate, plus 3 minutes per earlier stop, at most ±30, rounded to 5 minutes, and
    never before the window opens;
  - "Vi ste sledeći" or "Pre vas su još N dostave";
  - one preference-aware **"Dostava je na putu"** e-mail per box when the route starts.

### OSRM adapter

- `MAPS_PROVIDER=osrm` with `OSRM_URL` calls OSRM's `table` service
  (`/table/v1/driving/{lng,lat;…}?annotations=duration,distance`) with a 5 s timeout.
  Unroutable points and errors are rejected.
- `FallbackMapProvider` uses the development estimate if OSRM fails, and labels the result
  "development-haversine (osrm nedostupan)" on the route, so nobody mistakes it for road
  times.
- Config requires `OSRM_URL` with `osrm`. Production still refuses `development`. The readiness
  check reports OSRM as configured.
- **Running OSRM** (operations, not in this repo):
  1. Download the Serbia OpenStreetMap extract.
  2. Run `osrm-extract -p car.lua`, then `osrm-partition` and `osrm-customize`.
  3. Run `osrm-routed --algorithm mld` on a private network. Refresh the map data monthly.
- OSRM has **no live traffic**. A traffic-aware matrix (Google, Mapbox, HERE) would be another
  adapter on the same port, once there is a contract.

## Consequences

- Overlapping windows can share a van without late deliveries, and every estimate names its
  source.
- Customers get a narrowing range instead of only the two-hour window.
- The plan stays comparable with what actually happened.
- **Not built:**
  - GPS tracking of the van (estimates come from delivery events and time);
  - SMS or push notifications;
  - traffic-aware times;
  - moving stops between routes;
  - automatic reordering.
