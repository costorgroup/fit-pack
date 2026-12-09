# ADR 012 — Dispatch, driver workflow and cash on delivery

- Status: Accepted (Phase 6)
- Date: 2026-11-26

## Context

Phase 6 moves verified boxes from the kitchen to customers (spec §7.8, §11, §13.3, §15.6,
§17.6). There is no routing/map contract, no telematics and no live tracking; drivers use
phones; cash on delivery must never be shown as paid without the cash, and food safety must
hold until handover. Several subscriptions at one address are one courier stop but several
boxes, and reports must not mix those numbers.

## Decision

### Shipments (delivery batches)

- `DeliveryBatch` = one physical box for one subscription, delivery (dispatch) date and two-hour
  window — the same key as the packing manifest. Shipments are built from the same drops as
  production (ADR 011) for all three modes: same-day and evening-before windows, both days of
  a two-day box, one box per period in `MULTIPLE_DAILY`. Address, window and consumption dates
  are snapshots.
- States: `PLANNED → READY_FOR_DISPATCH` (only when its manifest is verified; database CHECK)
  `→ LOADED → OUT_FOR_DELIVERY → DELIVERED | FAILED`, `CANCELLED` when its days were skipped
  before dispatch. Planning is idempotent and never rewrites a box on its way.
- An entitlement is never consumed twice because a box arrives on another day: entitlement
  use stays at production lock (ADR 011).

### Routes and the map adapter

- `IMapProvider.matrix(points)` is the replaceable routing port. Only
  `DevelopmentMapProvider` exists: straight-line distance × 1.35 at 25 km/h, labelled
  `development-haversine` on every route and in the UI ("procena"). Replace it with a
  provider-backed matrix before relying on ETAs.
- Planning groups unrouted boxes by window, merges boxes at the same address into one stop,
  orders stops by cheapest insertion (not nearest neighbour), splits long tours by a maximum
  stop count and estimates arrival per stop; an estimate after the window end is flagged.
  Dispatchers reorder stops manually (estimates recomputed), assign an active driver and an
  active **refrigerated** van with enough capacity, or cancel a route that has not loaded.
- No map tiles or tracking: the admin shows a schematic from address coordinates; drivers get
  a "navigation" link that opens their own maps app.

### Driver workflow

- Every driver call checks that the route is assigned to the caller and the current state.
- Loading: each labelled meal is scanned into the vehicle (append-only `DeliveryScan` per unit
  and route, so a reattempted box is scanned again); only verified, in-date units of boxes on
  that route load; a box is `LOADED` when all its units are in.
- Departure: only on the dispatch date, every box loaded (or reported missing/damaged), and
  the cargo temperature recorded and within the van's limit (append-only
  `DeliveryTemperatureRecord`; an out-of-range reading is kept and the start refused).
- Stop: arrive → collect cash where due → hand over all boxes, or fail the stop with a reason
  (absent, wrong address, damaged, temperature, payment refused, missing, expired). Handover is
  refused for an expired unit and for unpaid cash due (`COD_REQUIRED`). A failed stop returns
  the food (`RETURNED`) and opens a `DeliveryException`.
- On time = handed over on the dispatch date inside the accepted window.
- The route completes when no stop is pending; a subscription completes when every meal day
  was delivered and no entitlement is left.

### Cash on delivery

- The order's outstanding amount (total − `COD_COLLECTION` ledger entries) travels with
  exactly one open box — the earliest; if that box fails it moves to the next open one.
- Collection must equal the amount due exactly (change is the driver's business; a customer
  who cannot pay → failed stop `PAYMENT_REFUSED`). It writes an append-only
  `DriverCashCollection`, a `COD_COLLECTION` ledger entry and an order event, and sets the
  order `COD_COLLECTED`. Nothing else ever marks a COD order paid.
- `DriverCashShift` per driver and local day: expected = Σ collections; the driver submits the
  counted cash; finance (`cash.settle`) reconciles — a difference needs a note — and the
  shift locks (database trigger); no collection can enter a closed shift.

### Exceptions

- Dispatchers resolve a failed box: `REATTEMPT` (same food back to dispatch, only within
  use-by and never after a temperature, damage or expiry problem) or `DISCARD` (food written
  off; compensation is a finance decision, Phase 7).

### Customer view

- `GET /v1/me/deliveries`: last week and the next two, with window, covered days, progress
  (scheduled → preparing → packed → loaded → on the way → delivered, or failed), cash to
  prepare and a plain-language problem. No ETA beyond "within your window". Calendar
  deliveries carry the same status.

### Reports

- Per dispatch date: consuming customers and meals (by eating date), production portions,
  boxes, unique addresses, stops, routes, couriers, mode distribution, delivered/on
  time/late/failed/reattempted, estimated kilometres, COD expected/collected/outstanding.

### Time

- Operations use an injectable global `Clock`. `DEV_CLOCK_OFFSET_MINUTES` (development only,
  refused in production configuration) shifts it to rehearse a future dispatch day.

### Permissions

- `delivery.assign` (dispatcher): shipments, routes, assignment, exceptions, reports.
  `delivery.settings`: vehicles, driver activation. `delivery.confirm` (driver): own routes
  only. New `cash.settle` (finance, operations manager): reconciliation.

## Consequences

- Production, packing, dispatch and cash share one chain of evidence: unit code → box → route
  → scan → handover or failure → cash, with append-only records where it matters.
- Not built: provider routing/geocoding, live ETA or tracking, proof-of-delivery photos or
  signatures (only if policy requires, with consent), offline outbox for drivers (the screen
  needs a connection; every action is idempotent by state so a retry is safe), customer
  notifications, multi-window routes and automatic driver allocation.
