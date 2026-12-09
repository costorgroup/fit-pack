# ADR 011 — Production planning, inventory, procurement, packing and traceability

- Status: Accepted (Phase 5)
- Date: 2026-11-26

## Context

Phase 5 turns locked meal days into food (spec §7.6–7.7, §12). The kitchen needs one frozen
production plan per dispatch day, exact stock with lots and expiry dates, requisitions that
round up to what suppliers actually sell, a HACCP-style check record, physical meal labels
in the right customer's box, and traceability both ways for recalls. No supplier ordering
integration, label printer driver or scanner SDK exists. Stock must never go negative.

## Decision

### Dispatch date and demand

- A meal is produced on the date its drop is **delivered** (dispatch date), not the date it
  is eaten. A dispatch date collects every drop delivered that day: same-day windows,
  evening-before windows (`dayOffset −1`) and both days of a two-day box. Drops are
  recomputed over each subscription's whole active schedule exactly like window
  reservations (ADR 010), so pairing never disagrees with what the customer sees.
  `MULTIPLE_DAILY` drops carry only their period's meal slots.

### Locking a production plan

- `POST /v1/admin/production-plans` (`production.lock`), one plan per kitchen and dispatch
  date (unique; advisory lock; 409 on a second attempt). Every subscription in the demand is
  row-locked (sorted) and the demand re-read.
- Refused (`422 PRODUCTION_BLOCKED`) while any day's selection cutoff has not passed, any meal
  is not `SELECTED`, or a re-check at lock finds a customer allergen in the approved snapshot
  (any relation), a missing snapshot or no validated holding time. Nothing is substituted.
- At lock: one batch per recipe version × portion tier with frozen requirements (purchased
  quantity, see below) and an estimated material cost; each selection points at its batch;
  days move to `IN_PRODUCTION`; one `CONSUME` entitlement entry per day (quantity 0 — the day
  was already reserved), guarded by a partial unique index; FEFO reservations for whatever
  stock exists. The demand (selections, windows, delivery dates) is stored as a snapshot and
  packing reads the snapshot, not live data.

### Quantities

- Purchased quantity = edible quantity ÷ edible yield, applied once. Sub-recipes scale by
  grams used ÷ the sub-recipe's finished batch weight. Packaging is per portion in pieces.
  Quantities are rounded up to 4 decimals; unit-conversion problems block the lock.

### Stock

- `StockLot` (ingredient xor packaging item, canonical unit, actual unit cost, supplier,
  expiry date, location, status) and an **append-only** signed `StockMovement` ledger
  (`RECEIPT`, `CONSUME`, `WASTE`, `ADJUST`, `RETURN`; sign enforced by CHECK). On hand = Σ
  movements; a deferred constraint trigger keeps every lot ≥ 0.
- `StockReservation` lowers _available_, never on hand. Allocation is FEFO: lots expiring
  before the day of use are never allocated; equal expiry → oldest receipt.
- Waste and corrections need a reason and can never take a lot below what is reserved.
  Quarantine (recall) removes a lot from availability and releases its reservations.

### Requisitions and purchase orders

- Demand per item and **per day of use**: committed (locked batches not covered by
  reservations) + optional forecast (selected meals on dates without a plan, labelled as
  forecast). Stock covers that dated demand FEFO — a lot counts only for days up to its
  expiry — including the safety buffer; open purchase orders (drafts included) count as
  incoming, so a second requisition never double-orders.
- Shortage = demand + buffer − covered − incoming, rounded **up** to whole supplier packs and
  the supplier's minimum order; the preferred offer is used, else the cheapest (ADR 007).
  Packaging is bought per piece at its supplier price. Manual pack changes need a reason.
- Approval (`procurement.approve`) creates one draft order per supplier with a price snapshot
  per line. "Sent" is a status change: staff send the order by their usual channel (no
  supplier integration). Receipt (`stock.adjust`) records accepted and rejected packs, lot
  code, expiry date (expired goods are refused), temperature and the actual pack price; each
  accepted line becomes a lot with a `RECEIPT` movement and the price variance is reported.
  Rejected packs stay outstanding on the order.

### Production execution and food-safety timing

- Batch states: `PLANNED → IN_PROGRESS → QC_PENDING → APPROVED_FOR_PACKING → PACKED →
RELEASED`, or `REJECTED` (reservations released; every affected meal goes to
  `SAFETY_REVIEW` with a staff change request).
- **Start** issues stock: reservations are topped up FEFO, every requirement must be covered
  (`409 STOCK_SHORTAGE`), and the exact reserved lots are consumed; the actual material cost is
  the sum of consumed quantity × lot unit cost.
- **Timing**: validated holding hours run from the end of production to the latest
  consumption (ADR 009). A batch may not start, complete or be packed if production time +
  holding hours ends before the end of the latest consumption day it serves (`422
PRODUCTION_BLOCKED`, with the earliest allowed start). The use-by on every label is the
  completion time + validated hours.
- Completion requires produced portions ≥ planned. QC records are append-only; the latest
  record per check counts; required checks are the recipe steps' checks (a default final
  check when a recipe names none). Approval needs every required check passed
  (`QC_INCOMPLETE`), and a failed check needs a corrective action.

### Packing, labels and verification

- Packing an approved batch creates one `PackageUnit` per portion (unique Crockford code
  `U` + 8 characters) in a manifest per subscription, delivery date and window. Labels carry
  the allergen snapshot (all relations), use-by, storage and reheating text, batch and
  kitchen, and a Code 39 barcode rendered in the browser (any keyboard-wedge scanner works).
  Meals no longer `SELECTED` (safety review after lock) never get a label.
- Scanning verifies a unit into its box: another box's unit (`WRONG_PACKAGE`), a discarded or
  expired unit, a meal under safety review, or a unit carrying one of the customer's
  **current** allergens (`ALLERGEN_RESTRICTION`) is refused. A fully verified box is
  `VERIFIED`; a day whose every portion is verified becomes `PACKED`; a batch whose units are
  all verified is `RELEASED`.

### Traceability

- Forward: lot → `CONSUME` movements → batches → units → customers (e-mail only with
  `customers.read`). Backward: unit code → batch → exact consumed lots, suppliers and expiry.

### Permissions

- Reads `catalog.read`; lock/reserve `production.lock`; start/complete/QC/approve/reject
  `production.release`; pack, manifests, scan, labels `packing.verify`; requisitions and
  orders `procurement.approve`; receipts, adjustments, quarantine `stock.adjust`.

## Consequences

- Inventory, procurement and production share one ledger, so stock, cost and traceability
  agree by construction; the database rejects negative stock and edits to history.
- Production timing is enforced in code with an injectable clock (integration tests run the
  shift at its real time of day).
- Later: dispatch and delivery confirmation (Phase 6) consume `PACKED` days and verified
  manifests; supplier e-mail/EDI ordering, printer drivers, temperature-probe integration,
  stock counts (cycle counting) and BullMQ jobs are out of scope here.
