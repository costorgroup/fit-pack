# ADR 010 — Checkout, payments, entitlements, consumption days and cutoffs

- Status: Accepted (Phase 4)
- Date: 2026-11-26

## Context

Phase 4 turns a quote into money and meals (spec §7.5–7.6, §10, §13; ADR list items 6, 8
and 10). No payment acquirer or IPS bank has been contracted, Redis/BullMQ is not available
in development, and every state change must be exactly-once and auditable.

## Decision

### Orders and checkout

- `POST /v1/checkouts` requires a verified e-mail, the terms of sale, an `Idempotency-Key`
  header (same key → same order) and a quote that re-validates (price, schedule, blockers).
  One order per quote (unique). The order copies the quote's amounts, lines and an address
  snapshot; lines and the `OrderEvent` timeline are append-only.
- Payment methods are rows (`PaymentMethodConfig`): enabled flag, cities, maximum package days
  and amount. Clients only see eligible methods; the API enforces the same rules at checkout.
  Bank transfer cannot be enabled until bank-feed reconciliation exists.
- Promotion redemptions are recorded per order and released when an order expires; limits
  (total, per customer, first order) are checked when quoting.

### Payment provider port and the development adapter

- `IPaymentProvider`: `createSession` (hosted page, no card data here) and `parseWebhook`
  (signature over the raw body). Only `DevelopmentPaymentProvider` exists; it is labelled as
  moving no money and its "hosted page" is the customer app's `/checkout/dev-pay` (native
  screen on mobile), backed by `/v1/dev/payments/*`, which is registered only outside
  production. Configuration refuses the development provider in production.
- Webhooks (`POST /v1/payment-webhooks/:provider`): `fp-signature: t=…,v1=HMAC-SHA256(t.body)`,
  5-minute replay window, constant-time comparison. Every event is stored with a unique
  `(provider, eventId)`; a processed event is a no-op. Amount, currency and order number must
  match the intent or the event is recorded as `REJECTED_MISMATCH` without any state change.
- States: intent `CREATED → PENDING → PAID | FAILED | EXPIRED`; order `PENDING_PAYMENT →
CONFIRMED | EXPIRED`, payment status separate. A browser redirect never changes state; the
  return page polls the server. Unpaid orders expire after 30 minutes (held capacity stops
  counting). A success that arrives after expiry is honoured (`LATE_PAYMENT_ACCEPTED`).
- Every capture is an append-only `FinancialLedgerEntry`.

### Cash on delivery

- Allowed only where configured (demo: packages up to 5 days, up to 15 000 RSD) and only with
  explicit customer acceptance (`codAcceptedAt`). The order is `CONFIRMED` with payment status
  `COD_PENDING` — never `PAID`; a database CHECK enforces it. Collection and reconciliation are
  Phase 6.

### Activation and entitlements (exactly once)

- Activation runs inside the payment (or COD) transaction, locks the order row and is guarded
  by the unique `subscription.orderId`. It writes `PURCHASE +N`, schedules N consumption days
  (`RESERVE −1` each), chooses safe defaults and confirms window capacity.
- Entitlements are a ledger (`PURCHASE`, `RESERVE`, `RELEASE`, `CONSUME`, `ADJUST`), never a
  counter. A deferred constraint trigger keeps the balance ≥ 0. Skipping releases a day and the
  schedule appends a replacement at the end; un-skipping takes back the latest still-editable
  appended day. `CONSUME` will be written at production (Phase 5), so a skipped or unfulfilled
  day is never counted as eaten.

### Consumption days and cutoffs

- A consumption day stores cutoff snapshots (selection, skip, delivery window) and the policy
  ids used. Policies are per kitchen, operation and optionally delivery mode, effective-dated
  and append-only; without one the defaults are 2 days before at 14:00 (selection/skip) and 1
  day before at 12:00 (window/address).
- `cutoff = lock date at local time`, where lock date = production anchor − lead days, moved
  earlier past kitchen closures (holidays); the anchor of both days in a two-day box is the
  first day. DST is handled by converting the local wall time per date (unit-tested across
  both switches).
- Closure days are not scheduled; the first day moves forward if its cutoff passed while the
  customer was paying.

### Meal selection and safety

- Defaults pick the highest-priority option that is `ELIGIBLE` for the customer (allergens,
  kitchen matrix, delivery-mode holding time, program), in their portion and without a paid
  supplement. Otherwise the slot is `ACTION_REQUIRED`; an unpublished menu is `PENDING_MENU`
  and is filled when the menu is published.
- Customer changes need the current `version` (conditional update → 409 `VERSION_CONFLICT`),
  must be before the selection cutoff (409 `CUTOFF_PASSED`) and are refused for unsafe meals
  (422 `ALLERGEN_RESTRICTION` / `UNSAFE_DELIVERY_HORIZON`). Preferences (excluded ingredients,
  other programs) never block an explicit choice. Supplement meals wait for delta payments.
- After cutoff the customer files a `ChangeRequest`; staff approval of a skip or meal change
  executes it with the same safety rules and an audit entry.
- Workflow E: changing allergens re-checks every future selection. Unsafe meals on editable
  days become `ACTION_REQUIRED`; on locked days `SAFETY_REVIEW` plus a staff change request.
  Nothing is substituted automatically.

### Window capacity

- `WindowReservation` per order, window and delivery date: `HELD` during payment (with expiry),
  `CONFIRMED` on activation, re-synced when days change. Checkout refuses a full window
  (`SLOT_FULL`) under a per-window advisory lock; a paid plan is never refused afterwards —
  overbooking is recorded on the order for operations.

### Scheduled jobs

- In-process jobs (every minute, `JOBS_ENABLED`): expire unpaid orders, lock days whose
  selection cutoff passed (final defaults or `ACTION_REQUIRED`, never a guess), and fill
  `PENDING_MENU` selections once a menu is published. Each job is idempotent, transactional and
  uses `FOR UPDATE SKIP LOCKED`, so catching up after downtime is safe. They move to BullMQ when
  Redis is part of the deployment.

## Consequences

- A real acquirer/IPS adapter implements `IPaymentProvider` and adds its webhook route; nothing
  else changes. Card data never touches FitPack.
- Refunds, fiscal receipts, COD collection, auto-renewal, plan upgrades and paid add-ons are
  later phases (5–7) on top of the ledgers introduced here.
