# ADR 013 — Refunds, fiscal receipts, reconciliation, analytics, content, privacy and security

- Status: Accepted (Phase 7)
- Date: 2026-11-26

## Context

Phase 7 makes the platform operable and reviewable before a pilot (spec §8.2, §13.2–13.4,
§15.1, §15.7, §16, §18, §26): money must be reconciled and fiscalised, management needs
comparable numbers, the website needs managed content and legal texts, customers need privacy
controls, staff accounts need two-factor sign-in, and operations need metrics, backups and a
readiness verdict. No fiscal (ESIR) provider, acquirer refund API or legal review exists yet.

## Decision

### Refunds and customer credit

- `Refund` (order, method, amount, reason, status, provider reference) with three methods:
  `ORIGINAL_PAYMENT` (card/IPS through the payment port's new `refund()`), `CASH` (cash-on-
  delivery orders) and `CREDIT` (customer credit ledger). Amount ≤ money received − already
  returned; a reason is required; one pending refund per order. Provider refunds run in two
  phases (record → provider call outside any transaction → finalise) so a slow provider never
  holds row locks; a failure is kept with its reason.
- Every completed refund writes the ledger (`REFUND` or `CREDIT`), sets the order
  `PARTIALLY_REFUNDED`/`REFUNDED` (database CHECK extended) and an order event.
- `CustomerCreditEntry` is append-only with a deferred trigger keeping each balance ≥ 0.
  Applying credit at checkout is not built yet (shown to the customer; support applies it).

### Fiscal receipts

- `IFiscalProvider.issue()` is the ESIR port; only `DevelopmentFiscalProvider` exists (receipt
  numbers `DEV-…`, nothing sent; production configuration refuses it).
- Business events enqueue a `FiscalDocument` inside their own transaction with a unique dedupe
  key: online capture → **advance** receipt; cash collected → **sale**; subscription completed
  for a prepaid order → **final** receipt closing the advance; money refund → **advance refund**
  (before the final receipt) or **sale refund**. Credit is not fiscalised here (voucher
  treatment is the accountant's call). The scheme is a proposal for the accountant.
- An in-process job issues due documents (`FOR UPDATE SKIP LOCKED`), retries with exponential
  backoff (1 → 60 min) up to 8 attempts, then waits for a staff retry; failures are alerts. An
  issued document cannot change (trigger); corrections are new documents.

### Reconciliation

- `GET /admin/finance/reconciliation` compares provider payments, the money ledger, cash
  collections vs reconciled shifts, refunds and fiscal receipts for a period and lists every
  mismatch (payment not booked, booking without payment, amount mismatch, refund failed or
  pending, cash not reconciled, cash discrepancy, receipt missing/failed/stuck) with an order
  reference. Nothing is corrected automatically.

### Analytics and alerts

- A period summary (sales, money in/out, production and material cost, stock waste, delivery,
  customers) next to the previous period of equal length, with a daily series; figures are read
  from the ledgers on demand (an `AnalyticsDailySnapshot` table is deferred until volume needs
  it). The alert center lists what needs a person (safety reviews, unissued receipts, failed
  deliveries, unreconciled cash, expiring lots, failed refunds, late purchase orders, deletion
  requests, change requests) with links.

### Website content

- `CmsPage` (page, legal, blog; draft/published; version) and `FaqEntry`, edited in admin
  (`content.write`), served by public endpoints and rendered with a small Markdown subset that
  produces tokens, never HTML. Legal texts show "awaiting legal review" until a named reviewer is
  recorded; editing a legal text clears the review. Seeded legal texts are labelled drafts.

### Privacy and notifications

- Customers download all their data (`GET /me/data-export`, JSON), set notification
  preferences and request deletion. Staff complete a request by **anonymisation** once no plan,
  cash or refund is open: contact and profile data, addresses (coarsened to ~1 km), allergens,
  exclusions and preferences go; orders, payments, fiscal and food-safety records stay
  (retention periods for counsel to confirm); all sessions are revoked.
- Preference-aware e-mails: a reminder before a meal-choice cutoff when a meal still needs a
  choice, and a failed-delivery notice; each sent once (`NotificationLog`). Transactional
  order/payment e-mails are not optional. Marketing consent is recorded with its time.

### Staff two-factor sign-in

- TOTP (RFC 6238, SHA-1, 6 digits, 30 s, ±1 step) with the secret encrypted at rest
  (AES-256-GCM, `MFA_ENCRYPTION_KEY`), replay protection (a step is accepted once), and eight
  one-time recovery codes stored as SHA-256. Enrolled staff send the code with the password
  (`MFA_REQUIRED` otherwise). With `STAFF_MFA_REQUIRED=true` (mandatory in production) staff
  without enrollment can only reach their profile and enrollment (`MFA_ENROLLMENT_REQUIRED`).

### Operations

- `GET /v1/metrics` (Prometheus text, bearer `METRICS_TOKEN`, disabled when unset): request
  counters/duration and business gauges for alerting (fiscal, e-mail, delivery exceptions,
  safety reviews, unreconciled cash, failed refunds).
- `GET /admin/system/readiness`: providers, MFA policy, legal review, kitchen approval, demo
  holding/allergen evidence, demo data, zones, payment methods, fiscal queue, support contact,
  store links and manual items (backups, load test, tax, pilot). Any blocker = no real money or
  food.
- `ops/` scripts: integrity check (money and food-safety invariants), backup (`pg_dump`),
  restore drill (scratch database + integrity check) and a load test for public endpoints.
- The global `Clock` is shared by every module (one time in tests).

## Consequences

- Money, receipts and cash can be reconciled to the order line, and the readiness page states
  plainly what blocks launch. Real ESIR, acquirer refunds, credit at checkout, push/SMS,
  analytics snapshots and a penetration test remain; each has a port or a checklist item.
