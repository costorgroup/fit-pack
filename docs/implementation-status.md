# Implementation status

Last updated: 2026-11-29 · Completed: **Phases 0–7**, Phase 8 multi-city/kitchen and routing/ETA, ADRs 016–035, mobile parity, the catalog/menu rework (ADR 023–026) driver splitting/map/confirmations (ADR 027) staff account + driver map (ADR 028) 7/21-day plans with a trial day (ADR 029) and renewal reminders (ADR 030) · Next: pilot launch blockers (`docs/launch-readiness.md`)

Production hostnames: `fitpack.rs` (website), `app.fitpack.rs` (customer app),
`admin.fitpack.rs` (admin), `api.fitpack.rs` (API).

## Phase 1 — Identity, roles and geography (complete)

| Area         | Delivered                                                                                                                                                                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts     | Register (terms consent, enumeration-safe), email verification by link **or** 6-digit code, resend with cooldown, login, refresh, logout, logout everywhere, forgot/reset password, change password, profile (name, Serbian phone → E.164, theme), session list and revocation                                                              |
| Security     | Argon2id; rotating refresh tokens with reuse detection; host-only `HttpOnly` `SameSite=Strict` cookies for web/admin (separate names), bearer tokens in secure storage for mobile; CSRF origin check; account lockout after 10 failures; per-IP auth rate limits; deny-by-default guard; staff permissions only on staff sessions (ADR 003) |
| RBAC         | 12 roles and 29 permissions as data (seeded catalog), optional city/kitchen scoping, staff invitations (set-password link), role changes and disable/enable with mandatory reasons, protection against removing the last super admin or self-disable                                                                                        |
| Audit        | Append-only `AuditLog` enforced by a database trigger; staff, role, session and password events recorded with actor, reason, IP, user agent and request id                                                                                                                                                                                  |
| Email        | Transactional outbox with an in-process dispatcher (ADR 004); Serbian templates; development adapter writing to `.local/mail` and the admin **Razvojno sanduče** page                                                                                                                                                                       |
| Geography    | City → service area → delivery zone (GeoJSON + bounding box) → kitchen; exact point-in-polygon serviceability (ADR 005); public `cities` and `serviceability` endpoints                                                                                                                                                                     |
| Addresses    | Customer addresses with map pin / device location, coverage check on save (`ADDRESS_NOT_SERVICEABLE` outside zones), single default, soft delete, strict per-user isolation                                                                                                                                                                 |
| Onboarding   | Server-side draft wizard state machine; Profile and Address steps implemented; later steps listed and marked for Phases 2–3                                                                                                                                                                                                                 |
| Customer web | Register, verify (link or code), login, forgot/reset, onboarding with Leaflet map, dashboard, profile (details, theme synced to account, password, devices, logout)                                                                                                                                                                         |
| Admin        | Staff login, permission-filtered navigation, dashboard counts + system status, staff management, customer list with search/paging, audit log, dev mailbox, invitation acceptance and password reset                                                                                                                                         |
| Mobile       | Login, register, verify by code, forgot password, protected tabs, home with verification/onboarding cards, onboarding profile + native map address step with device location, profile with logout and theme                                                                                                                                 |

### Verification evidence (local, 2026-11-25)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm format:check`: pass.
- `pnpm test`: 131 unit/component tests pass (API 39, theme 60, ui-web 7, api-client 7, emails 5, contracts 3, utils 3, i18n 2, mobile/ui-native 5).
- `pnpm test:integration`: 35 tests against real PostgreSQL 17 in a dedicated `fitpack_test` database (auth flows, token reuse, cookies/CSRF, lockout, RBAC, invitations, audit immutability, serviceability, address isolation, onboarding).
- Playwright: 30 tests pass on desktop and Pixel 7 viewports, including the full journey register → verify by code → login → onboarding → serviceable address, staff invitation, and permission-filtered navigation, with zero console/hydration errors and no horizontal scrolling.
- Mobile: `expo export` produced iOS and Android bundles containing the configured LAN API URL; `expo install --check` clean.

### Not verified in this environment

- Docker Compose (Docker not installed) and Redis (API reports `degraded`).
- The Expo app on a physical phone (to be done by the product owner with Expo Go, see README).
- The CI workflow (no remote repository yet).

## Phase 0 — Repository foundation (complete)

Monorepo, five apps, theme system, Emotion SSR, ADRs 001–002, CI workflow. See git history and
`docs/adr/`.

## Decisions and deviations

- Email uses a database outbox instead of BullMQ (ADR 004); BullMQ arrives with scheduled jobs.
- PostGIS deferred; zones are GeoJSON with exact in-API point-in-polygon (ADR 005).
- No geocoding search yet: customers pin the location on a map or use device location; no
  provider has been contracted. OpenStreetMap tiles are for development only.
- Seeded Kragujevac delivery zone and kitchen are **demo data**, not operational approvals.
- `@hookform/resolvers` pinned to 7.0.8 instead of 7.0.9: the newer release was younger than
  pnpm's minimum release age (supply-chain policy) and we did not bypass the policy.
- Audit-log actor foreign key is `RESTRICT`: account deletion requests will anonymise users.

## Design refresh (2026-11-25, between Phase 1 and Phase 2)

Requested after Phase 1, then revised against the neateat.app reference. Recorded in ADR 006.

- Apps renamed to match hostnames: `apps/web` = website (fitpack.rs, `@fitpack/web`),
  `apps/app` = customer app (app.fitpack.rs, `@fitpack/app`). The `x-fp-client: web`
  API header value is unchanged (it means "browser customer client").
- Type: Poppins (display), DM Sans (body), M PLUS U (numbers) on web and native.
- Color: brand lime `#8CDF25`; buttons use a deepened shade (`#4D7B14`) with white text, cream/olive neutrals, `accent.strong` for
  text-less indicators; guarded brand-row migrations; emails pick readable button text.
- Component kit on web and native (see ADR 006 §5) with galleries at `/ui-kit` (web, dev)
  and Profil → "UI komponente (razvoj)" (mobile, dev).
- Website: transparent/frosted sticky header (logo · centered links · actions, phone menu),
  store buttons driven by brand settings ("uskoro" until URLs exist), new hero with an
  animated SVG meal and nutrition cards (example values, reduced-motion aware).
- Verified: lint/typecheck/unit (web 21, native 10, theme 89, …)/build, 35 integration
  tests, Playwright 32/34 against dev servers (2 = known dev-only React warning on 404
  pages; production 404 is clean), iOS export bundles exactly the 10 font files.
  Not verified: the Expo app on a physical phone.

## Phase 2 — Food catalog and inventory master data ✅ (2026-11-25)

Decisions: ADR 007 (decimals, units, yield, cost snapshots). Migrations
`20261125170000_food_catalog` (tables + CHECKs, partial unique indexes, integrity triggers)
and `20261125170100_catalog_reference_data` (14 allergens, 9 nutrients — all environments).

- **Data**: ingredients (canonical unit, measured density/piece weight, edible yield, aliases),
  allergen relations (`CONTAINS / MAY_CONTAIN / CROSS_CONTACT_RISK` + evidence), versioned
  nutrition (basis, source, estimate flag), suppliers, pack-size offers (one preferred per
  ingredient), append-only supplier and packaging price history, packaging SKUs (food-contact
  flag), recipes with versions, lines (ingredient or approved sub-recipe), steps with QC checks,
  STANDARD/LARGE portions with packaging, and append-only cost/nutrition/allergen snapshots.
  Customer allergens (hard constraints) and excluded ingredients (preferences) are separate
  relations, with policy acceptance.
- **Calculators** (`apps/api/src/modules/catalog/calc`, decimal.js, unit-tested): unit
  conversion that refuses unmeasured cross-dimension conversions, offer choice (preferred,
  else cheapest per unit), nested batch cost with yield, portion cost + packaging, nutrition
  totals per portion and per 100 g, allergen propagation through sub-recipes and optional lines.
- **Workflow**: DRAFT → IN_REVIEW → APPROVED → RETIRED; approval needs `recipes.approve` +
  `allergens.review`, a four-point checklist and complete costs, then freezes snapshots.
  Database triggers block edits to non-draft versions and any change to snapshots/prices.
- **API**: `/v1/admin/{ingredients, ingredient-options, allergens, nutrients, suppliers,
supplier-items, packaging, recipes, recipe-versions/:id[/submit|return|approve|retire|
analysis], sub-recipe-options}`, `/v1/me/food-profile`, `/v1/public/allergens`,
  `/v1/catalog/ingredients`. New permission `catalog.read`.
- **Admin UI**: Namirnice (list, create, detail with allergens/nutrition/offers), Dobavljači
  (offers, price history, new prices), Ambalaža, Recepti (list, versions, editor with live
  cost/nutrition/allergen analysis and approval checklist), Alergeni, Nutritivne vrednosti.
- **Demo seed** (dev only, labelled DEMO): 19 ingredients, 6 suppliers, 4 packaging items,
  3 approved recipes (sauce sub-recipe, chicken bowl with STANDARD/LARGE, oat porridge) and
  1 draft with a missing price.
- **Exit check met**: approved example recipes with exact ingredient and portion costs —
  integration test with kg/L/piece prices (194.17 / 284.00 RSD), plus demo recipes.
- **Also fixed**: credential forms now submit with POST (a pre-hydration submit put the
  password in the URL); Latin dates in admin (`sr-Latn-RS`); OpenAPI nullable optional fields.
- **Verified**: unit tests (calc 13 + all packages), 42 integration tests, Playwright 39 passed
  (2 = known dev-only 404 warning; 1 skipped mobile-only), builds, iOS export (10 fonts).
- **Deferred on purpose**: kitchen cross-contact matrix and customer eligibility checks
  (Phase 3, with menus); labour/energy/overhead cost layers (Phase 3 pricing,
  `OverheadCostRule`); stock lots, purchase orders and receipts (Phase 5); customer food-profile
  UI (Phase 3 onboarding); dietary tags.
- **Needs people**: food-safety review of the allergen list against the current Serbian
  rulebook; real suppliers, prices and verified nutrition sources.

## Phase 3 — Menu, packages, quote and onboarding completion ✅ (2026-11-25)

Decisions: ADR 008 (publishing workflow, cost layers, margin guardrail, quote) and ADR 009
(allergen eligibility, cross-contact matrix). Migrations `20261126090000_menus_packages_pricing`
(tables, CHECKs, partial unique indexes, integrity triggers) and
`20261126090100_meal_slot_reference_data` (5 meal slots, all environments).

- **Kitchen safety**: per-kitchen allergen matrix (absent / controlled / not controlled /
  unknown) and per-kitchen validated holding hours for approved recipe versions (revocable,
  never edited). Changes need `allergens.review`, evidence, and are audited.
- **Menus**: cycles per kitchen (≤ 63 days) → days → options on approved versions, portion
  tiers, supplements, default priority, capacity, programs. Publish checks (overlap,
  approval, allergen snapshot, holding validation; < 2 options warns). Published cycles are
  frozen by triggers.
- **Catalog as data**: packages (meal slots × quantity), durations (consumption days),
  programs; delivery modes, periods and two-hour windows per service area.
- **Pricing**: effective-dated price books per city (gross RSD, VAT per price), zone
  surcharges, append-only cost assumptions per kitchen, live margin per price (material,
  waste, labour + energy, packing, delivery per drop, payment fee, contribution, overhead,
  operating margin, minimum gross). Publishing below the floor needs
  `pricing.override_margin` + reason; successors close predecessors; no retroactive dates.
- **Promotions**: percent/fixed, caps, minimum subtotal, validity; discounts are capped at the
  margin floor with an explicit warning.
- **Quote**: deterministic server quote (package + surcharge × drops − promo, exact VAT split),
  schedule of drops for all three modes, first consumption/delivery date estimate, warnings
  (menu not yet published, days without a safe option) and blockers (unverified email, kitchen
  not approved, allergen profile not serviceable / under review). Stored immutably; 2 h expiry;
  `validate` re-checks.
- **Onboarding**: all 9 steps on web and mobile — program + exclusions, explicit allergen
  declaration + policy, package/portion/days, delivery mode, windows per period, duration +
  promo, review with quote → `COMPLETE`. Changing an answer rewinds to the first dependent step.
- **Customer UI**: web and mobile Menu with per-meal eligibility and reasons; dashboard plan
  card; shared labels/helpers in `@fitpack/contracts`.
- **Admin UI**: Meniji (list + editor), Paketi i programi, Bezbednost kuhinje, Načini i termini,
  Cenovnici (list + editor with live margin preview), Troškovi i marže, Promocije.
- **Website**: `/meal-plans` and `/weekly-menu` render published data on the server (ISR 5 min);
  `/pricing` redirects to `/meal-plans` (ADR 042).
- **API**: `/v1/admin/{kitchens…, programs, menus…, menu-options, menu-days, packages,
durations, promotions, price-books…, package-prices, service-areas…, delivery-windows}`,
  `/v1/public/{menus, plans, meal-slots, programs}`, `/v1/me/{menu, plan-options}`,
  `/v1/quotes[/:id[/validate]]`, `/v1/me/onboarding/{steps/*, quote}`. New permissions
  `menus.write`, `pricing.write`, `pricing.override_margin`, `delivery.settings`.
- **Demo seed** (dev only, labelled DEMO): kitchen set active/approved, allergen matrix (nuts
  not controlled, celery/mustard unknown), 6 more approved recipes, holding validations,
  3 modes with periods/windows, 3 programs, 4 packages, 4 durations, cost assumptions, a
  price book where every price sits at or above its margin floor, promo `PROBA10`, and a
  published four-week menu from the current Monday.
- **Exit check met**: an eligible user configures a package and gets the same exact quote on
  web and mobile — integration test compares the wizard quote, a browser cookie session and a
  native bearer session field by field against the published price.
- **Verified**: lint, typecheck, format, unit tests (API 80 incl. 26 new calculator tests,
  contracts 5, …), 58 integration tests (16 new), all 7 builds, iOS export; Playwright on dev
  servers: full customer wizard to a confirmed plan on desktop and Pixel 7, website pricing and
  weekly menu, admin price book/menu/kitchen safety/delivery/packages/costs.
- **Fixed on the way**: days-per-week control overflowed on phones; RSD amounts now always show
  two decimals unless whole (`1.456,50 RSD`).
- **Deferred on purpose**: add-ons and per-day upgrades, window capacity reservation,
  promotion redemption counting (Phase 4 with orders); exact cutoffs (Phase 4 cutoff engine);
  planning/production/dispatch safety stages and allergen-change quarantine (Phases 4–6);
  scenario planner and actual-vs-estimated costs (Phases 5/7); public meal detail pages.
- **Known**: a first-time seed prints a `pg` deprecation warning ("client.query() when the
  client is already executing a query"); harmless, not yet traced. Customer menu meal
  selection is read-only until subscriptions exist.
- **Needs people**: real cost assumptions and VAT classification (accountant); HACCP
  validation of holding times and the allergen matrix (food-safety officer); real packages,
  prices, windows and zones.

## Phase 4 — Orders, payments and subscription calendar ✅ (2026-11-26)

Decisions: ADR 010. Migrations `20261127090000_checkout_subscriptions` (orders, payments,
ledgers, subscriptions, entitlements, consumption days, selections, change requests, cutoff
policies, closures, window reservations + CHECKs and triggers) and
`20261127090100_payment_method_reference_data` (methods, all disabled).

- **Checkout**: idempotent (`Idempotency-Key`), verified e-mail, terms of sale, re-validated
  quote, eligible method only (server-enforced), promotion redemptions with limits, address
  snapshot, append-only lines and timeline, held window capacity (`SLOT_FULL`).
- **Payments**: provider port + clearly labelled **development adapter** (no money): hosted
  page `/checkout/dev-pay` (web) / native screen (mobile), HMAC-signed webhooks with replay
  window, idempotent `(provider, eventId)`, amount/currency/order checks, failure + retry,
  30-minute expiry, late payments honoured, capture ledger, confirmation and failure e-mails.
- **Cash on delivery**: configurable limits, explicit acceptance, `COD_PENDING` (never PAID).
- **Activation exactly once**: entitlement ledger (balance ≥ 0 by trigger), consumption days
  with cutoff snapshots, safe default meals, confirmed window reservations.
- **Cutoff engine**: per-kitchen effective-dated policies per operation/mode, closures moving
  locks earlier, two-day boxes locking together, DST-safe; defaults when unset.
- **Calendar**: meal choice (version-checked, safety-checked), skip/unskip with automatic
  rebalancing, change requests after cutoff, overview (next cutoff, next delivery, action
  items, unpaid order), billing history.
- **Workflow E**: allergen changes flag unsafe future meals (`ACTION_REQUIRED`) and locked ones
  (`SAFETY_REVIEW` + staff change request); nothing is auto-substituted.
- **Jobs** (in-process, idempotent, SKIP LOCKED): order expiry, cutoff locks, defaults after
  menu publication.
- **Admin**: Porudžbine (list/detail with payments, ledger, timeline), Pretplate (ledger, days,
  safe staff meal choice, staff skip), Zahtevi za izmenu (approve/reject with execution),
  Načini plaćanja (toggles and limits, audited), Rokovi i neradni dani (policies, closures).
- **Mobile**: checkout, development payment screen, status polling, Calendar tab, day editor,
  home overview.
- **Demo seed**: CARD/IPS/COD enabled for the development adapter, cutoff policies and 2027
  holiday closures (to be confirmed) for the demo kitchen; demo window capacity 500.
- **Exit check met**: a development-adapter payment activates a real subscription exactly
  once (integration test replays the signed event and a second success event: one
  subscription, 10 days, balance 0, one capture), and changes lock at cutoff (selection,
  skip and lock-job tests).
- **Verified**: lint, typecheck, format; unit tests (API 93 incl. cutoff 7, selection 4,
  signatures 2; emails 7; contracts 6 …); 72 integration tests (14 new); all 7 builds;
  Playwright: full journey register → wizard → checkout → development payment → calendar →
  meal change on desktop and Pixel 7, plus admin orders/subscriptions/settings pages.
- **Found and fixed on the way**: CORS preflight did not allow `Idempotency-Key`.
- **Deferred on purpose**: real acquirer/IPS (needs contract), refunds and fiscal receipts
  (Phase 7), COD collection and reconciliation (Phase 6), paid supplements/add-ons, plan
  upgrades, auto-renewal, cutoff-reminder notifications, address/window change execution after
  approval (recorded only), BullMQ.
- **Known**: demo two-day mode leaves breakfasts without a safe default (30 h validated holding
  < 54 h) — correct behaviour with the demo data, shown as "Potreban izbor".
- **Needs people**: merchant acquirer and IPS bank, legal terms of sale/cancellation for
  perishable food, accountant review of COD/advance handling, operations to confirm kitchen
  holidays and cutoff times.

## Phase 5 — Kitchen, procurement and inventory execution ✅ (2026-11-26)

Decisions: ADR 011. Migration `20261128090000_kitchen_inventory_procurement` (storage
locations, lots, append-only stock ledger with a deferred non-negative balance trigger,
reservations, requisitions, purchase orders and receipts, production plans/batches/
requirements, append-only QC records, package units and manifests; day statuses
`IN_PRODUCTION` and `PACKED`; one `CONSUME` entitlement per day by partial unique index).

- **Production plan** per kitchen and dispatch (delivery) date: preview of demand, blockers
  (cutoff not passed, unresolved meals, allergen re-check at lock) and needs vs usable stock;
  lock freezes batches per recipe × portion tier, requirements (purchased qty = edible ÷
  yield, sub-recipes by finished weight, packaging), estimated cost, `CONSUME` per day and
  FEFO reservations.
- **Stock**: lots with expiry/location/actual unit cost, signed append-only movements,
  reservations (lower available only), waste/corrections with reasons (never below
  reserved), receipt without an order, quarantine (releases reservations).
- **Requisitions**: committed + optional forecast demand per day of use, FEFO coverage by
  stock (a lot covers days up to its expiry, buffer included), open orders as incoming,
  rounding to supplier packs/minimums, overrides with reasons, approval → one draft PO per
  supplier → sent (manual channel) → receipt into lots with price variance.
- **Batches**: start issues exact lots (cost snapshot), completion ≥ planned portions, QC
  record (append-only, corrective action on failure), approval, rejection to staff review,
  packing into labelled units per customer box. **Food-safety timing**: start/complete/pack
  refused when validated holding hours would end before the meal's consumption day.
- **Packing**: manifests per subscription/delivery/window, scan verification (wrong box,
  expired, safety review, current customer allergens refused), printable Code 39 labels,
  days → `PACKED`, batches → `RELEASED`.
- **Traceability**: lot → batches → units → customers (contacts only with `customers.read`) and
  unit code → batch → lots/suppliers.
- **Admin**: Proizvodnja (preview, lock, batches), Smena (serije), Pakovanje (boxes, scan,
  labels), Zalihe (stock, lots, waste/correction, receipt without order, movements),
  Trebovanje (requisitions, purchase orders, receipts), Sledljivost.
- **Customer apps**: day statuses "U pripremi" / "Spakovan" in calendars (web and mobile).
- **Demo seed**: storage locations and an opening stock count (chicken, avocado and the large
  box deliberately short). `pnpm --filter @fitpack/api demo:cutoff` (development only) moves
  the next selection cutoff to now so a dispatch day can be locked today.
- **Exit check met**: integration test locks approved demand into batches, generates a
  requisition → supplier PO (pack-rounded) → receipt into lots, issues exact lots FEFO,
  completes, QCs, approves and packs units, verifies boxes (wrong box and allergen refused),
  and traces unit ↔ lot; no lot is negative, CONSUME is written once per day, the ledger
  refuses edits and over-consumption, early production is refused.
- **Verified**: lint, typecheck; unit tests (API 104 incl. kitchen calc 11; utils 5 incl.
  Code 39); 75 integration tests (3 new, rerunnable on the persistent test DB); live run in
  the dev admin (screenshots).
- **Found and fixed on the way**: requisitions first ignored lots expiring mid-period and
  could not use spare stock for the buffer (over-ordering) — now FEFO per day of use; a demo
  run produced 3 days early and labelled a breakfast with a use-by before its day — the timing
  gate above was added. The dev database still holds those 29.11 demo units (append-only
  history; scanning refuses them once the use-by passes).
- **Deferred on purpose**: dispatch/delivery (Phase 6), supplier e-mail/EDI, label-printer
  and scanner SDKs (Code 39 + keyboard-wedge scanners work), temperature probes, cycle counts,
  partial-batch production, BullMQ.
- **Needs people**: real holding-time validation (HACCP), supplier pack sizes/minimums and
  lead times, storage temperature ranges, label legal text review (Serbian food labelling).

## Phase 6 — Dispatch, driver and COD settlement ✅ (2026-11-26)

Decisions: ADR 012. Migrations `20261129090000_dispatch_driver_cod` (vehicles, driver
profiles, delivery batches, routes, stops, scans, exceptions, temperature records, cash shifts
and collections; CHECKs: box ready only with a manifest, started route has a driver,
refrigerated van has a limit; append-only scans/temperatures/collections; reconciled shift
locked; no collection into a closed shift) and `20261129090100_delivery_scan_route` (pickup
scans per route).

- **Shipments** for all three modes from the production drops; ready only after packing
  verification; skipped days cancel unrouted boxes.
- **Routes**: replaceable map port with a labelled development adapter (straight line × 1.35,
  25 km/h); boxes at one address share a stop; cheapest-insertion order; estimates with window
  breach flags; manual reorder; assignment of an active driver and a refrigerated van with
  capacity; cancel before loading; schematic (no fake map or tracking).
- **Driver** (phone screen in admin): own routes only; scan every meal into the van; start on
  the dispatch date with cargo temperature within limit; arrive, collect exact cash, hand over
  (refused for expired food or unpaid cash) or fail with a reason; navigation link.
- **Cash on delivery**: amount due travels with the earliest open box; exact collection →
  ledger + `COD_COLLECTED`; refused payment never marks paid; driver submits the counted cash,
  finance reconciles with a note for any difference and the shift locks.
- **Exceptions**: reattempt (within use-by, not after temperature/damage/expiry) or discard.
- **Customer**: `Dostave` (web and mobile) with progress timeline and cash to prepare;
  calendar deliveries show status. **Closure**: subscription completes when every meal day was
  delivered.
- **Reports**: per day customers/meals, portions, boxes, unique addresses, stops, routes,
  couriers, modes, on time/late/failed/reattempted, km estimate, COD expected/collected/
  outstanding.
- **Admin**: Dostave (boxes, exceptions, report), Rute, Vozači i gotovina; Vozač: Današnja
  ruta, Predaja gotovine. Demo seed: two refrigerated vans, active driver profile for
  `vozac@fitpack.test`, new `dispecer@fitpack.test`.
- **Exit check met**: integration test takes one COD order from checkout through 5 produced,
  packed, routed and delivered days — cash collected once, order `COD_COLLECTED`,
  subscription `COMPLETED`, shift reconciled with a recorded difference and locked, report
  showing 5 boxes delivered on time and the cash. A second test covers a shared stop, wrong
  meal, inactive driver, warm van, warm cargo, unpaid handover, refused payment →
  reattempt, other driver's route, and customers kept out of driver/admin APIs.
- **Verified**: lint, typecheck (all packages); unit tests (API 109 incl. routing 5); 77
  integration tests (2 new; kitchen and delivery suites share `test/ops-helpers.ts`); admin,
  customer app and API builds; mobile Android bundle; live run in the dev apps with the
  development clock offset (screenshots).
- **Found and fixed on the way**: pickup scans were unique per unit (a reattempted box would
  have counted as loaded without rescanning) — now per route; `Clock` was provided per module
  (tests could not set one time for all) — now global; routes could start days early — now
  only on the dispatch date.
- **Deferred on purpose**: provider routing/geocoding and live ETA, proof-of-delivery
  photo/signature (only if policy requires), driver offline outbox, customer notifications,
  refunds/credits for failed deliveries (Phase 7), multi-window routes, BullMQ.
- **Needs people**: real van temperature limits and cold-chain procedure, COD cash handling
  rules (who counts, deposit to bank), failed-delivery and compensation policy, a routing/map
  provider contract.

## Phase 7 — Analytics, fiscalization, content and launch readiness ✅ (2026-11-26)

Decisions: ADR 013. Migrations `20261130090000_finance_content_privacy_security` (refunds,
credit ledger, fiscal documents, CMS pages, FAQ, privacy requests, notification preferences and
log, staff TOTP; CHECKs; append-only credit with non-negative balance; issued receipts locked)
and `20261130090100_order_partial_refund_check`.

- **Refunds and credit**: to card/IPS (payment port `refund()`, two-phase), in cash (COD) or as
  credit; limited to money received, reason required, ledger + order status + timeline.
- **Fiscal receipts**: ESIR port with a labelled development adapter; advance on online payment,
  sale on cash collection, final receipt when a prepaid plan is delivered, refund receipts;
  queue with retries/backoff, staff retry, issued receipts immutable.
- **Reconciliation**: money in/out per method and every mismatch (payment ↔ ledger ↔ cash ↔
  receipts) with an order reference.
- **Analytics**: sales, money, production/material cost, stock, delivery and customers vs the
  previous period, daily chart and table; **alert center** on the dashboard.
- **Content**: pages, legal texts (review recorded by name, cleared on edit) and FAQ in admin;
  the website renders them (safe Markdown subset), legal drafts show "awaiting legal review".
- **Privacy**: data export, deletion requests → anonymisation (records kept), notification
  preferences (web and mobile), cutoff reminder and failed-delivery e-mails that respect them.
- **Security**: staff TOTP two-factor sign-in with recovery codes, encrypted secrets, replay
  protection; `STAFF_MFA_REQUIRED` enforced by the guard (mandatory in production).
- **Operations**: `/v1/metrics` (token), readiness page/endpoint, `ops:integrity`,
  `ops:backup`, `ops:restore-drill`, `ops:load-test`; runbooks (backup/restore, monitoring,
  incidents, pilot) and `docs/launch-readiness.md`.
- **Exit check met**: `pilot.int.test.ts` — 16 customers (card/COD, lunch/three meals,
  allergies, 15 addresses, two vans) through one dispatch day with an allergen added after
  lock, a customer not at home (discard + credit), a refused cash payment (reattempt + paid)
  and a fiscal outage (retry); afterwards every COD order is collected, all receipts issued,
  cash reconciled, no reconciliation blockers, no negative stock, CONSUME once per day, reports
  consistent. Production readiness checklist completed with owners (blockers are the people
  and contracts above).
- **Verified**: lint, typecheck (all packages); unit tests (API 113 incl. TOTP vectors, utils 7
  incl. Markdown safety, emails 8); 85 integration tests (8 new incl. the pilot); integrity
  check passes on dev and test databases; load test on the dev API 326 req/s, p95 84 ms, 0
  errors; dependency audit reviewed (3 transitive tooling findings documented).
- **Deferred on purpose**: real ESIR/acquirer refunds (contracts), credit applied at checkout,
  SMS/push, analytics snapshot tables, BullMQ, external penetration test, store publishing.
- **Needs people**: everything marked ⛔ in docs/launch-readiness.md.

## Phase 8 (part) — Multi-city & multi-kitchen ✅ (2026-11-26)

Scope chosen: multi-city and multi-kitchen only. The rest of Phase 8 waits for pilot evidence.
Decisions are in ADR 014. Migration `20261201090000_kitchen_capacity` adds
`Kitchen.dailyCapacityPortions`, nullable, CHECK > 0.

- **Admin → Gradovi i kuhinje** (`/settings`) covers:
  - cities;
  - service areas (activation guarded);
  - zones as pasted GeoJSON (validated);
  - kitchens with daily capacity and the areas they serve, with priorities;
  - food-safety approval, under its own permission and audited;
  - a **city launch checklist** (13 items with links). A city can't go live until it passes.
- **Demand split**:
  - a quote picks the first kitchen of the area with room on every plan date;
  - if every kitchen is full, the quote is refused (`KITCHEN_UNAVAILABLE`);
  - checkout re-validates the quote (`KITCHEN_CHANGED`);
  - the menu and plan options follow the same choice.
- **Admin → Kuhinja → Opterećenje kuhinja** shows meals vs capacity per kitchen and day.
- **Price books** can be cloned from another city; zone surcharges are not copied.
- **Website**: a city switcher on pricing and the weekly menu (`?grad=`) once two cities are
  live.
- **Exit check met**: `multicity.int.test.ts` configures a city with 2 kitchens using only
  admin APIs. It then verifies that:
  - checkout works, with no seed and no code;
  - production previews are isolated per kitchen;
  - plans spill over by capacity;
  - a full city refuses new plans;
  - permissions hold (finance cannot change cities or approve kitchens).
- **Dev demo data**: "Kraljevo (DEMO)" was configured in the development database through
  the admin API only:
  - 2 kitchens with capacity 60 and 40, 1 zone, daily delivery, a cloned price book, menus,
    vans and invited drivers;
  - 3 demo orders FP-000006 to FP-000008.
- **Verified**: lint and typecheck for all packages; all unit tests (including the capacity
  picker); 86 integration tests in 12 files (1 new); production builds of API, website, web
  app and admin, plus the iOS/Android export.
- **Not built** (outside the chosen scope): dynamic routing/ETA, B2B, referrals, personalisation,
  stored-card billing, store publishing, moving plans between kitchens, per-slot capacity.

## Phase 8 (part) — Routing & live ETA ✅ (2026-11-26)

Decisions are in ADR 015. Migration `20261202090000_live_route_eta` adds live ETA fields to
stops and routes.

- **Window-aware routes**: stop order respects each stop's window and shortens driving and
  waiting. "Spoji preklapajuće termine" puts overlapping windows (18–20 with 19–21) in one van.
- **Live ETAs**: recomputed after start, arrive, deliver and fail, and every 3 minutes for
  running routes. The plan is kept for on-time reporting. Late stops raise an alert.
- **Re-optimise** the remaining stops: dispatcher (admin Rute) and driver (phone screen);
  audited, never automatic.
- **Customers**: an arrival range and "Pre vas su još N dostave" in Dostave (web and mobile),
  plus one "Dostava je na putu" e-mail per box (respects preferences).
- **OSRM adapter** (`MAPS_PROVIDER=osrm`, `OSRM_URL`): road times from a self-hosted OSRM
  server, with a labelled fallback to the estimate when it is down.
- **Verified**:
  - `routing.int.test.ts`: a combined route with 3 customers stays inside every window; live
    ETAs appear and follow the courier; one e-mail per box; customer ranges and queue
    positions; the driver re-optimises; a stuck courier at 21:30 raises flags and an alert.
  - Unit tests for ordering, simulation, ETA range, the OSRM adapter and fallback, config, and
    the e-mail.
  - All checks pass: 87 integration tests in 13 files; typecheck, lint and unit tests for
    every package; builds of every app.
- **Dev demo**: route R261129-M9Q-01 (Kraljevo, 29.11.) combines 18–20 and 19–21 in one van.
- **Not built**: GPS van tracking, SMS/push, traffic-aware times, moving stops between routes.

## UI refresh — dashboard shell, auth and onboarding ✅ (2026-11-26)

Decisions are in ADR 016.

- **Auth**: split layout in admin and app. The brand panel stays put and only the form changes
  (it animates in). There is a theme button on top.
- **Dashboard shell** (`DashboardShell` in ui-web) for admin and customers:
  - a rail of round category icons, logo on top, theme and account menu at the bottom;
  - a sub-navigation panel for the active category;
  - phones: a drawer (admin) or bottom tabs (customer).
- **Theme modal**: previews for light, dark and system; blurred, animated backdrop (`Modal`).
- **Onboarding** (`/onboarding`, its own layout): six-section stepper and progress, X with a
  confirmation, back and next pinned at the bottom, and one question per screen with picture
  tiles (ingredients, allergens, time of day) and picture cards.
- **Verified**:
  - ui-web unit tests for Modal, ThemeModal and DashboardShell;
  - a catalog integration test for the full ingredient list;
  - e2e: the customer journey through the new onboarding, the admin rail and drawer, and the
    theme modal;
  - all checks and builds pass.

## Food groups and allergen review ✅ (2026-11-26)

Decisions are in ADR 017. Migration `20261203090000_food_groups_and_allergen_review`.

- Admin **Grupe namirnica**: 44 starting groups with pictures (built-in library or a validated SVG
  upload) and suggested allergens; ingredients get a group.
- Onboarding tiles come from groups. An exclusion is saved per group and covers ingredients
  added later.
- **Allergen review:** an empty allergen list must be confirmed ("nema alergena"). Recipe
  approval is refused while any ingredient, including in sub-recipes, is unreviewed. The allergen
  editor is now picture tiles with several allergens and a relation for each.
- Fixed: every ingredient edit returned 500 (audit serialization of decimals).
- **Verified:** catalog.int (approval gate, group exclusions covering later ingredients, SVG
  refusal), unit tests (SVG checks, unreviewed detection), and the catalog e2e test (confirm
  "no allergens", then approve).

## Nutrition profile ✅ (2026-11-26)

Decisions are in ADR 018. Migration `20261204090000_nutrition_profile`.

- **Optional, consented body questions in onboarding** (one per screen): sex, date of birth,
  height, weight, everyday activity, training days and type, goal, pregnancy/breastfeeding
  (when relevant), then the result. The result shows daily kcal and protein, carbohydrates and
  fat (Mifflin–St Jeor, with safety floors).
- The **meal step** recommends a package and portion from real menu calories, preselects it and
  shows the coverage.
- **"Moji ciljevi"** (Profil): targets, a weight chart and history, edit, reminder interval,
  delete. The home page asks "Da li se nešto promenilo?" when due.
- **Verified:**
  - `nutrition.int.test.ts`: consent, history, reminder and snooze, recommendation, export,
    deletion, under-18, pregnancy;
  - unit tests for targets and package fit;
  - an e2e journey for the body questions and progress;
  - all checks pass: 90 integration tests in 14 files; typecheck, lint and unit tests for every
    package; builds of every app.

## Household profiles ✅ (2026-11-26)

Decisions are in ADR 019. Migration `20261205090000_household`.

- **People:** a customer adds up to 6 people. Each has their own address, allergens, foods to
  avoid, nutrition profile, plan, calendar and deliveries, with their name on the box label. They
  have no login; their e-mails go to the owner.
- **Acting for a person:** the `x-fp-person` header on household routes only, with ownership
  checked. Audit entries name the owner.
- **Paying:** "Plati za sve" makes one hosted payment (`PaymentGroup`) for several orders; each
  order keeps its own intent, ledger, receipt and refunds. Each person can also be paid for
  separately.
- **App:** a Domaćinstvo page, a "Prikaz za" switcher, "Plan za: …" in onboarding, and a
  combined checkout. **Admin:** a household badge on customers.
- **Verified:**
  - `household.int.test.ts`: ownership, header scope, separate allergens, the audit actor,
    group payment and replay, per-order captures, mail to the owner, a refund against the group,
    removal blocked by an active plan, the export;
  - e2e: adding a person and switching;
  - all checks pass: 91 integration tests in 15 files.

## Mobile app parity ✅ (2026-11-27)

The Expo app now matches the web customer app from ADRs 016–019.

- **Onboarding** (`/onboarding`, one route): the same six sections and progress, X with a
  confirmation, one question per screen, and back and next pinned above the keyboard.
  - Picture tiles for food groups, allergens and delivery windows.
  - The optional body questions and their result.
  - The recommended package, preselected.
  - "Plan za: Ana" when setting up a plan for someone else.
  - The old per-step routes are gone.
- **Moji ciljevi** (`/progress`): targets, a weight chart (tap a point to see its value), adding
  a measurement, body data, reminder interval, history and delete. There is an edit form for all
  body data (`/nutrition`). Home asks "Da li se nešto promenilo?" when the reminder is due.
- **Household**:
  - "Prikaz za" switcher in the tab header;
  - a Domaćinstvo screen (add, edit, remove, set up a plan, goals, pay for one person);
  - "Plati za sve" with one Idempotency-Key;
  - group handling in the dev-pay and status screens.
- Profil links to Moji ciljevi and Domaćinstvo, and the theme choice is three preview cards
  (light, dark, and a split one for system), as on the web. The home greeting and the setup card follow the
  chosen person.
- **Verified:**
  - mobile typecheck and lint;
  - Jest, 13 tests, including the new birth-date and redirect parsing tests;
  - `expo export` for iOS and Android;
  - turbo typecheck, lint and test, 39 of 39.
- **Not checked on a device or simulator**, since none is available here. Open it in Expo Go to
  try the flow.

## Household copying and profile takeover ✅ (2026-11-27)

Decisions are in ADR 020. Migration `20261206090000_household_invite_and_copy`.

- **Copy from another person** (Domaćinstvo, "Preuzmi od…", or ticked when adding a person):
  the address, foods to avoid, and allergens as a suggestion only. The person still confirms
  their own allergen answer, and once they have answered, copying allergens is refused.
- **Take over a profile**: "Pozovi da preuzme profil" e-mails a link to the person. On
  `/household-claim` they set a password; the profile becomes their own account with the same
  plan, calendar and history, and leaves the owner's household. The owner gets an e-mail.
- Web and mobile Domaćinstvo screens. The claim page is on the web.
- **Verified:**
  - `household.int.test.ts` covers copying, the no-duplicate address, the source outside the
    household, the allergen-answer lock, the invite rules (own address, once a minute), the
    claim, an address already in use, token reuse, login, and mail reaching the person;
  - e2e: invite from the page, claim while the owner is signed in on the same browser, then
    sign-in, on desktop and mobile viewports.

## Phone notifications ✅ (2026-11-27)

Decisions are in ADR 021. Migration `20261207090000_push_notifications`.

- **What arrives on the phone:** the meal-choice reminder, "Dostava je na putu" with the arrival
  range, and a failed delivery, each once. They use the existing preferences.
- **Mobile:** Profil → "Obaveštenja na ovom telefonu". It asks for permission, registers the
  phone, and unregisters it on sign-out. Opening a notification goes to its screen and, for a
  household member, switches to that person.
- **Household members:** their notifications go to the owner's phone, as "Sara: …".
- **Development adapter (labelled):** nothing is sent. Admin → Razvoj → **Razvojna
  obaveštenja** shows every message. Without an EAS project the app registers a labelled
  development token, so the flow works in Expo Go.
- The Expo adapter (`PUSH_PROVIDER=expo`) is ready but has not been tried against Expo.
- **Verified:**
  - `push.int.test.ts`: registration rules, the token moving between accounts, unregister, staff
    refused, household routing to the owner, the dev inbox, and the dispatcher's send, retry and
    disable-on-"not registered";
  - the reminder test checks the push and the preference;
  - Expo sender unit tests;
  - mobile typecheck, lint, Jest and `expo export`.

## Settings-style Profil (web + mobile), glass tab bar, black dark theme ✅ (2026-11-27/28)

Decisions are in ADR 022.

- **Profil**: a header (avatar, name, e-mail; plan, household and credit at a glance), a
  settings search, and grouped rows with icon tiles. Each row opens its own page: Lični
  podaci, Lozinka i bezbednost (password, devices, sign out everywhere), Porudžbine i kredit,
  Obaveštenja, Izgled, Privatnost i podaci, O aplikaciji, plus Moji ciljevi and Domaćinstvo.
- **Tab bar**: a floating, icon-only pill. It has a backdrop blur on iOS and a tint on
  Android, and pages scroll under it.
- **Dark theme everywhere**: neutral blacks (`#000000` / `#121212` / `#1C1C1E`) instead of
  olive, in mobile, web, admin and the website.
- **Web Profil**: the same hub at `/profile`, with sub-pages `/profile/account`, `security`,
  `notifications`, `appearance` and `privacy`. Theme sync now runs on every page.
- Mobile Lični podaci can edit name and phone.
- **Verified:**
  - mobile typecheck, lint and Jest (14, including settings search);
  - theme tests (127), which now include contrast checks for the black set;
  - `expo export`;
  - turbo, 39 of 39;
  - builds of every web app;
  - e2e: the web Profil (search, a sub-page, the black dark background) on desktop and mobile,
    plus the theme tests.
- Not checked on a device.

## Catalog rework 1/4: categories, pictures, supplier contacts, per-offer yield ✅ (2026-11-28)

Decisions are in ADR 023 (migration `20261208090000_catalog_categories_contacts_offers`).

- **Kategorije namirnica** (admin, replaces Grupe namirnica):
  - add, rename and reorder categories;
  - delete a category by moving its ingredients to another one.
- **Namirnice:**
  - a picture for each ingredient (library drawing or validated SVG);
  - an optional "Ne jedem ovo" tile for customers;
  - create and edit in one dialog with tabs;
  - allergens and nutrition in their own dialogs;
  - delete with confirmation: refused while a recipe uses the ingredient, archived when
    history exists.
- **Dobavljači:**
  - company data (PIB, MB, address, account, website);
  - any number of contacts, one primary;
  - offers with pack size, price per pack and the supplier's own edible yield;
  - "Nova cena" with price history;
  - everything in dialogs, every delete confirmed;
  - suppliers and offers with history are archived, not lost.
- **Costing:** the preferred offer is used, otherwise the cheapest per edible unit. Purchasing
  requirements use the same yield rule.
- **Customers (web + mobile onboarding):** tiles are now ingredients marked for onboarding.
  Former group exclusions were converted to ingredient exclusions.
- **Verified:**
  - API unit tests (153, including per-offer yield);
  - all integration tests (16 files, 99 tests, including 5 new catalog-structure tests);
  - monorepo typecheck and lint;
  - catalog e2e on desktop (ingredient, allergens, supplier offer, recipe and approval, all
    through the new dialogs).
- **Next in this rework:**
  - 2: recipe builder;
  - 3: repeating N-day menu rotation per kitchen, with multi-recipe options, alternatives and a
    drag-and-drop builder;
  - 4: weekdays-only or every day, delivery daily or every two days.

## Catalog rework 2/4: recipe builder ✅ (2026-11-28)

Decisions are in ADR 024 (migration `20261209090000_recipe_picture`).

- **Recipes:**
  - created in a dialog with name, meal type, description and picture;
  - the list shows pictures and ingredient and step counts;
  - deleting (with confirmation) only works while the recipe has nothing but drafts;
  - a draft of a newer version can be discarded.
- **Builder:**
  - ingredients come from a searchable list with pictures, ingredients or sub-recipes, with
    "Dodaj i sledeću";
  - steps have an instruction, time, temperature and control point, and can be reordered;
  - batch, storage and portions with packaging are edited in their own dialogs;
  - every dialog saves immediately, and removing anything asks first.
- **Approval:** approve, return and retire are dialogs.
- **Verified:**
  - integration tests (16 files, 101 tests, including 2 new recipe-builder tests);
  - monorepo typecheck, lint and unit tests;
  - the catalog e2e test on desktop, now running the whole recipe flow through dialogs.
- **Fixed on the way:** inputs no longer show "200" as "2" (trailing zeros were stripped
  from whole numbers in the supplier price dialog).

## Catalog rework 3/4: repeating menu rotation, combined meals, drag-and-drop builder ✅ (2026-11-29)

Decisions are in ADR 025 (migration `20261210090000_menu_rotation_and_combos`).

- **Rotation:**
  - a kitchen's menu is N days (from 1) and repeats from its start date until a successor
    starts;
  - publishing asks for the start date and ends the running menu the day before;
  - customers' meals on days not yet locked are chosen again (defaults) or flagged (their own
    choices).
- **Combined meals:**
  - one meal can combine up to 4 recipes;
  - alternatives in the same meal group are what customers choose between;
  - production, packing and traceability get one selection row per recipe.
- **Programs** only pre-select the default meal; every customer sees the whole menu.
- **Admin builder:**
  - day timeline, recipe search, colored meal-group boxes;
  - drag and drop: new alternative, serve together, move between groups or days;
  - click-based alternative without a mouse;
  - edit and publish dialogs, copy for changes, confirmed deletes.
- **Existing date menus** were converted without changing what any date serves. The demo seed
  is now a 14-day rotation with one combined lunch.
- **Verified:**
  - unit tests (API 157, including rotation, program default and combined default);
  - integration tests (16 files, 102 tests, including the new rotation lifecycle and
    combined-meal selection rows);
  - monorepo typecheck and lint;
  - e2e: the drag-and-drop builder and the menu screens on desktop.
- **Known:** one full integration run timed out two delivery tests under load (5 s limit,
  about 3.3 s each alone). The next two full runs passed.
- **Next:** 4/4, weekdays-only or every day, and delivery daily or every two days.

## Catalog rework 4/4: weekdays or every day, daily or every-two-days delivery ✅ (2026-11-29)

Decisions are in ADR 026 (migration `20261211090000_daily_or_two_day_delivery`).

- **Customers** choose meals on weekdays only (Mon–Fri) or every day including the weekend,
  and one delivery a day or one every two days. Per-meal delivery and 6 days a week are gone
  from onboarding (web and mobile), quotes, plan options, the website price list and admin
  (delivery settings, price book editor, cutoff policies).
- **Database:** per-meal delivery is switched off and cannot be switched on again. New prices,
  quotes and subscriptions must be 5/7 days and daily or every-two-days. History is unchanged.
- **Cloned price books** leave the old combinations out. Old onboarding answers with those
  values are asked again.
- **Verified:**
  - integration tests (16 files, 104 tests, including 2 new);
  - monorepo typecheck, lint and unit tests;
  - e2e: the customer onboarding journey with the new days question, admin price book and
    delivery settings.
- **Test database:** its demo delivery windows (500 stops) were full of reservations from
  earlier runs, so their capacity was raised to 5000 in `fitpack_test` only.
- **The catalog/menu rework (ADR 023–026) is complete.**

## Drivers: split by neighbourhood, move customers, map, double confirmation, indicators ✅ (2026-11-29)

Decisions are in ADR 027 (no migration).

- **Planning (Rute):** the dispatcher ticks the drivers working that day. Each wave of
  addresses is split so that every driver gets their own part of town and total driving is
  shortest. Each route is ordered for the customers' windows, and drivers (and their default
  van, when it fits) are assigned.
- **Moving a customer:** "Drugi vozač" on a stop moves it to another driver's planned route,
  and both routes are re-ordered. A route left empty is cancelled. Refused after loading.
- **Map:** Leaflet with the kitchen, numbered stops, the next stop and the line. With OSRM
  configured the line follows streets; otherwise it is straight and the caption says so.
  Shown to the dispatcher and the driver. The driver also gets "Navigacija kroz celu rutu"
  (Google Maps through the next 10 stops).
- **Driver confirmations:**
  - "Dostavljeno" asks "Da li ste sigurni?" before sending;
  - "Nije dostavljeno" asks for a reason and an optional comment, then a second confirmation.
- **Indicators (30 days):** Ø minutes per delivery, Ø driving to an address, Ø time at the
  address, % on time and deliveries. Shown in "Vozači i gotovina", while planning and
  assigning, and as "Moj prosek" for the driver.
- **Fixes:**
  - the Dispečer role could not list kitchens (403), so it could not plan routes;
  - drivers and vans are now limited to the kitchen's city (list, planning, assignment).
- **Verified:**
  - unit tests (API 165), including the split and the indicators;
  - integration tests (16 files, 105 tests), including splitting, other-city and inactive
    drivers, moves and paths;
  - monorepo typecheck and lint;
  - screens checked in the browser (dispatcher on real data; driver flows with mocked
    responses, nothing confirmed).

## Staff account, driver map with own position, demo routes ✅ (2026-11-29)

Decisions are in ADR 028 (no migration).

- **Moj nalog**, a menu group of its own for every staff role, with one page per topic:
  - Profil (`/account`): name, phone;
  - Lozinka (`/account/password`);
  - Prijavljeni uređaji (`/account/devices`): sign out one device, or all with a confirmation;
  - Potvrda u dva koraka (`/account/two-step`).

  Every edit opens in a dialog. `/security` redirects to Potvrda u dva koraka.

- **Driver map** always at the top of "Današnja ruta":
  - the pickup kitchen, plus the route and stops when there is one;
  - own position as a blue dot (browser geolocation, not sent anywhere; needs HTTPS on a phone);
  - "Moja lokacija" and "Navigacija kroz celu rutu".
- **"Samo spremne kutije"** when planning routes (`readyOnly`).
- **Demo:** `pnpm --filter @fitpack/api demo:driver-routes` gives `vozac@fitpack.test` real
  routes for today through the running API.
- **Verified:**
  - integration tests (16 files, 105 tests);
  - new e2e `staff-account.spec.ts` (desktop and phone);
  - monorepo typecheck and lint;
  - screens checked in the browser as `vozac@fitpack.test`.

## Plans of 7 or 21 days and a one-day trial ✅ (2026-11-29)

Decisions are in ADR 029 (migration `20261212090000_weekly_plans_trial_day`).

- **Offer:**

  | Plan       | Radnim danima      | Svaki dan          | Note                                                     |
  | ---------- | ------------------ | ------------------ | -------------------------------------------------------- |
  | Probni dan | 1 day              | 1 day              | once per customer and per address (`TRIAL_ALREADY_USED`) |
  | 7 dana     | 5 days with meals  | 7 days with meals  |                                                          |
  | 21 dan     | 15 days with meals | 21 days with meals |                                                          |

  The earlier 2-day trial and 5/10/20-day plans are no longer sold; existing subscriptions run
  out.

- **Durations in weeks** (`PlanDuration.weeks`, `mealDays`) are used by quotes, price-book
  margins, plan options, the website price list and admin "Trajanja".
- **Price notice:** the next period is charged at the price valid at renewal. Shown on web, on
  mobile and on the website.
- **Verified:**
  - integration tests (16 files, 107 tests);
  - unit tests in all packages;
  - monorepo typecheck and lint;
  - e2e onboarding journey (21 days → 15 days with meals) and admin price book.
- **Next:** automatic renewal once the bank's card-on-file billing is confirmed (reminders and
  one-click renewal: ADR 030).

## Renewal reminder and one-click renewal ✅ (2026-11-29)

Decisions are in ADR 030 (migration `20261213090000_renewal_reminders`).

- **Reminders:**
  - by e-mail and on the phone, 3 days before the plan ends and 12 h before the last moment to
    continue without a pause;
  - a trial gets one message on its day;
  - each is sent once, never after renewal, and can be switched off ("Podsetnik za obnovu").
- **The message** lists the next period's prices and says plainly when the customer's price
  changed.
- **Obnova paketa** (web `/renew`, phone `renew`, home banner): 7 or 21 days at today's prices,
  then the usual checkout. The renewal quote starts the day after the current plan.
- **Two plans back to back:**
  - the home overview shows the plan running now;
  - a skipped day never lands on the next plan's day.
- **Verified:**
  - integration tests (17 files, 110 tests);
  - unit tests in all packages;
  - monorepo typecheck and lint;
  - screens checked in the browser.

## Real e-mail delivery (SMTP), reply address, one-click unsubscribe ✅ (2026-12-01)

Decisions are in ADR 031 (no migration). The operator guide is
`docs/ops-runbooks/email-setup.md`.

- **Sending:** `EMAIL_PROVIDER=smtp` sends through Amazon SES (or Resend, Brevo, Postmark) by
  configuration only. Replies go to `EMAIL_REPLY_TO`, e.g. `podrska@fitpack.rs`.
- **Unsubscribe:** optional notifications carry a one-click unsubscribe (the Gmail/Yahoo
  "Unsubscribe" button) and a confirmation page at `/unsubscribe`. Order, payment and sign-in
  e-mails cannot be switched off.
- **Verified:**
  - unit and integration tests for the token, the headers and the routes;
  - the page was tried in the browser.

  Real SES delivery waits for the owners' AWS and Cloudflare setup.

- **Phase 2:** done, see ADR 032.

## Support inbox: podrska@ e-mail and app messages ✅ (2026-12-01)

Decisions are in ADR 032 (migration `20261214090000_support_inbox`).

- **Incoming e-mail:** a Cloudflare Email Worker (`infra/cloudflare/email-worker`) delivers
  e-mail to `podrska@`, signed, to the API. Replies continue their thread; quotes are removed;
  auto-replies are ignored. If the API is down, the Worker forwards to a backup mailbox.
- **Admin › Podrška:**
  - list with filters and search, unanswered first;
  - conversation with the customer card and orders;
  - answers by e-mail from `podrska@` (threaded), internal notes, assignment and statuses.
- **Customers:** "Podrška" on web and phone (new message, conversation, reply). A push
  notification on our answer.
- **Permission:** `support.inbox` for Super administrator, Menadžer operacija and Podrška.
- **Verified:**
  - unit and integration tests (`support.int.test.ts`);
  - e2e `support.spec.ts`;
  - the Worker run against a real MIME message;
  - typecheck and lint.

## Private staging deployment files ✅ (2026-12-01)

The files are in `infra/deploy/`; the guide is `docs/ops-runbooks/staging-deploy.md`.

- **What runs:** one server with Docker Compose — PostgreSQL 17, Redis, the API (migrations on
  start), website, customer app, admin, and Caddy (automatic HTTPS, password in front of the
  three websites, `noindex`).
- **Mode:** `NODE_ENV=staging`. Payments, e-mail and push are simulated, so nobody outside is
  reached.
- **Scripts:** server setup (Docker, firewall, swap, updates); deploy from a laptop with
  `push.sh` (rsync + build); daily `pg_dump` backups.
- **Verified without Docker:**
  - each image's build steps in a clean copy: API, website, customer app and admin, with no API
    reachable during the build;
  - the built API started in `staging` mode with only environment variables.

  The images themselves still need a first build on the server.

## Notification center and security notices ✅ (2026-12-16)

Decisions are in ADR 033 (migration `20261216090000_notification_center`).

- **Bell and center:** a bell with the unread count, and an "Obaveštenja" center on web and
  phone. Every notice is kept there: reminders, delivery, support, orders and security.
- **New-device sign-in:** an e-mail and a notice, with "Nisam bio ja", which signs out all
  devices and sends a new-password link.
- **More security notices:** lockout and password-change notices.
- **Device lists** show device names ("Chrome na Windows-u").
- **Demo seed:** the demo menu now continues after 2026-12-20, with an open-ended rotation.
- **Verified:**
  - integration tests (21 files, 121 tests);
  - unit tests in all packages;
  - monorepo typecheck and lint;
  - bell and center checked in the browser.

## The customer's city: chosen first, changed by staff or on request ✅ (2026-12-17)

Decisions are in ADR 034 (migration `20261217090000_customer_city`).

- **Onboarding** (web and phone) asks for the city first; addresses, the map and quotes stay
  within it.
- **Choosing and changing the city:**
  - the customer chooses freely until the first order, then sends a request (Profil › Lični
    podaci › Grad dostave);
  - staff approve or reject it (Zahtevi za izmenu › Promena grada), or change the city directly
    (Kupci › Grad › Promeni).
- **Timing:**
  - "posle kraja paketa" schedules the move for the day after the last day with meals;
  - "što pre" cancels the open days for a refund or credit; locked days are still delivered,
    then the move happens.
- **Verified:**
  - integration tests (22 files, 124 tests);
  - unit tests in all packages;
  - monorepo typecheck and lint;
  - the e2e onboarding journey;
  - screens checked in the browser.

## Announcements for everyone ✅ (2026-12-17)

Decisions are in ADR 035 (migration `20261218090000_announcements`).

- **Admin › Kupci › Obaveštenja:**
  - maintenance, price changes and news;
  - for all customers, one city, customers with an active plan, or staff;
  - the number of recipients is shown before sending;
  - sent now or scheduled; can be cancelled, and a banner can be taken down early.
- **Channels:**
  - the notification center, always;
  - a banner in the app for a chosen period: web, phone home screen, and the admin for staff;
  - e-mail and push when chosen. News e-mails go only to customers who agreed to news.
- **Delivery:** a job sends in batches of 500; nobody gets the same announcement twice.
- **Permission:** `announcements.send`, for the super administrator and the operations manager.
- **Verified:**
  - integration tests (23 files, 127 tests);
  - unit tests in all packages;
  - monorepo typecheck and lint;
  - screens checked in the browser.

## Theme menu, cookie consent and legal documents ✅ (2026-12-17)

Decisions are in ADR 037 (migration `20261220090000_legal_documents_cookie_consent`); operations
in `docs/ops-runbooks/legal-and-consent.md`.

- **Theme:**
  - the preference is in a first-party `fp-theme` cookie, set before paint (no flash, no wrong
    icon) and synced across tabs;
  - the footer has an icon button that opens the theme modal (as in app and admin) and a cookie
    settings icon.
- **Cookie consent:**
  - categories, a registry and immutable published revisions with material-change detection;
  - a fail-closed provider with code-defined adapters only;
  - banner and preferences dialog (only when something optional is offered: today nothing is);
  - append-only receipts without personal data;
  - admin Pravno i privatnost › Registar kolačića, Kategorije kolačića, Objava i istorija
    saglasnosti.
- **Legal documents:**
  - versioned terms, privacy and cookie policy (immutable after publication, one in force);
  - registration confirms the exact versions;
  - a server-side gate (`LEGAL_ACCEPTANCE_REQUIRED`) with a blocking review on web and phone;
  - public pages and version history on the website;
  - admin Pravni dokumenti with preview, review record, publish and completion counts.
- **Permissions:** `legal.manage` (super admin, content editor), `legal.publish` (super admin).
- **Not published automatically:** the old CMS texts are drafts; development publishes only a
  necessary-only cookie revision.
- **Verified:**
  - integration tests (25 files, 144 tests, incl. `legal.int.test` and
    `cookie-consent.int.test`);
  - unit tests in all packages;
  - monorepo typecheck and lint;
  - Playwright `theme`, `consent` and `legal` specs (desktop + Pixel 7);
  - iOS `expo export`;
  - screens checked in the browser.

## Open items owned by the business

- Payment acquirer (card + IPS), fiscalization (ESIR), SMS/email providers, map/geocoding provider.
- Real delivery zone polygons and kitchen details for Kragujevac (and any further city —
  replace the Kraljevo DEMO data or hide it in admin).
- Food-safety/HACCP review; legal review of terms and privacy (terms version is `2026-11-draft`).
- Final brand assets; store accounts.

## Site password and feature switches (account sign-up) ✅ (2026-12-10)

Decisions are in ADR 033 (migration `20261215090000_feature_switches`).

- **Site password:** `SITE_BASIC_AUTH=user:password` puts an HTTP Basic password in front of the
  website, customer app and admin (`src/proxy.ts` in each). Read at run time; unset = off; a
  malformed value locks the sites.
- **Admin › Sistem › Funkcije:** switches for technical features, with a reason and an audit entry
  for each change. Permission `settings.features` (Super administrator).
- **Otvaranje naloga:** when off, sign-up answers `REGISTRATION_CLOSED` on web, app and phone.
  Existing accounts, staff creation and household profiles keep working.
- **Verified:**
  - unit tests (`basic-auth.test.ts`) and integration tests (`features.int.test.ts`);
  - a production build of the website, started with and without the password.

## E-mail provider: Resend; noreply@ and contact@ ✅ (2026-12-10)

Decisions are in ADR 034 (no migration, no code change in the SMTP adapter).

- **Sending:** Resend over SMTP replaces Amazon SES in the setup guide
  (`docs/ops-runbooks/email-setup.md`). Receiving stays on Cloudflare Email Routing.
- **Addresses:** the app sends as `noreply@fitpack.rs`; support is `contact@fitpack.rs` (defaults,
  the customer support page, the Worker docs). `filip@` and `zoran@` forward to Gmail and send
  through Resend with "Send mail as".
- **Verified:** typecheck, lint and tests; real delivery waits for the owners' Resend account.

## Sign-up closed page, Zaposleni in dialogs, QR code for two-step sign-in ✅ (2026-12-11)

- **Sign-up off (ADR 033):** `GET /v1/public/features`. The customer app and the phone app show a
  "registration closed" page instead of the sign-up form and hide "Napravi nalog" on the login
  page.
- **Admin › Zaposleni:** "Dodaj zaposlenog" in the page header opens the invitation in a dialog.
  Roles and access are changed in dialogs too. Quick search (name or e-mail, without diacritics)
  and status/role filters in a dialog; a "Poslednja prijava" column.
- **Two-step sign-in:** the setup shows a QR code drawn in the browser from the `otpauth://` link
  (`uqr`, no outside service). The typed key and the phone link remain as alternatives.
- **Verified:** typecheck, lint, unit and integration tests; e2e for the staff invitation dialog
  and quick search; screenshots of every new screen (desktop and phone).

## Website without sign-up buttons; two-step staff sign-in with a code field ✅ (2026-12-11)

- **Website (ADR 033):** while sign-up is off, the header, home, plans and weekly menu show no
  sign-up buttons. Cached pages pick up a change within about 30 seconds.
- **Admin sign-in:** step 1 asks for e-mail and password; accounts with two-step sign-in then see
  only the code (or "Koristi rezervni kod", typed with or without the dash). A wrong code empties
  the boxes and puts the cursor back in the first one.
- **`PinInput` (`@fitpack/ui-web`):** six boxes in two groups of three. Typing moves on, Backspace
  steps back, arrows move, and a pasted or autofilled code fills every box. Used for the sign-in
  code and in "Potvrda u dva koraka" (setup and switching off).
- **Verified:** unit tests (`pin-input`, 7 tests); a browser run of the sign-in steps (typing,
  Backspace, paste, wrong code, recovery code) with the API answers stood in; the website with
  sign-up closed on a local database (desktop and phone).

## Loading screen instead of a flash of the dashboard ✅ (2026-12-11)

- **Admin and customer app:** the auth gates now wrap the whole shell. While the session is
  checked (or the browser is on its way to the sign-in page) only `SessionSplash` shows: the logo
  and a spinner on the theme background, faded in after 150 ms so a fast check shows nothing.
  Signed-out visitors never see the navigation or the frame.
- **Why not in the Next proxy:** the session cookie lives only on the API host (ADR 003), so the
  apps' own servers cannot tell whether someone is signed in; the API authorizes every request.
- **Verified:** unit tests (`session-splash`); a browser check that the frame never appears for a
  signed-out visit to `/dashboard` (admin and customer app), the splash with a slowed session
  check, and a signed-in reload.

## Search as you type, instant filters, aligned buttons, centred avatar ✅ (2026-12-11)

- **Searches** (ingredients, recipes, orders, customers, subscriptions, support inbox): run 300 ms
  after typing stops (`useDebouncedValue`), without "Traži" buttons; a new search starts on page 1.
  Dropdown filters already applied at once; the Zaposleni filters now apply on each click
  ("Poništi" / "Gotovo"). No browser-drawn clear "×" in search fields.
- **Buttons next to labelled fields** line up with the field's box: `Field` carries `data-field`,
  and the admin's `SRow` aligns to the bottom when it holds one (fixes every input + button row).
- **Avatar (and the other round shell buttons):** no browser button padding, so the avatar is
  centred in its hover ring.
- **Verified:** measured in a browser (avatar 0 px off centre; one request for a typed word; input
  and button bottoms equal); the whole desktop e2e suite passes (36 tests, one worker).

## Diet programs, calorie packages, partial package, five plan lengths ✅ (2026-12-23)

Decisions are in ADR 038 (migrations `20261223090000_calorie_portion_tiers` and
`20261223090100_diet_programs_calorie_packages`).

- **Programs:** Raznovrsno, Visokoproteinsko, Riblje, Vegansko, Vegetarijansko, Keto, each with a
  protein/carbs/fat split; the last four never default to a meal from outside the program.
- **Packages:** 1600–3000 kcal for men and 1300–2600 kcal for women, marked for losing, keeping or
  gaining weight from the customer's own data, with one recommended; full day or partial (two
  meals of three and a snack).
- **Lengths:** test day, one week and three weeks, the last two without or with weekends.
- **Admin:** calorie portions of a recipe in one click, "Popuni cene" in a draft price book, macros
  and strictness of a program, kind of a package.
- **Verified:** unit and integration tests; e2e of the whole wizard to a paid plan (desktop and
  phone size); the upgrade with demo data on a copy of the development database.
- **Not verified:** the mobile app on a device or simulator (types, lint and unit tests only).

## The real menu: 91 recipes, market prices, meal photos ✅ (2026-12-23)

Decisions are in ADR 039 (migration `20261224090000_recipe_photo`; `pnpm db:menu` installs it).

- **Menu:** 19 breakfasts, 24 lunches, 24 dinners and 24 snacks in a repeating 14-day rotation; at
  least two choices per diet for every meal of every day, fish or meat for the mixed diet.
- **Photos:** 78 free pictures with their authors; 13 meals use a placeholder.
- **Demo menu:** its recipes are retired and its ingredients hidden; past orders keep them.
- **Verified:** unit tests of the menu; installation on a copy of the development database, on an
  empty one and twice in a row; the browser suite on desktop and phone size.
- **Open:** suppliers' declarations, holding
  times, test cooking, the kitchens' allergen procedures; the mobile app on a device.

## Price groups, price list for Kragujevac, `pnpm dev` ✅ (2026-12-24)

- **Prices (ADR 040, migration `20261224100000_price_groups`):** two price groups of diets in the
  price book, quotes, renewals, website, apps and admin; the approved list is published for
  Kragujevac with `pnpm db:prices`. Kraljevo is switched off.
- **`pnpm dev`** starts the local database when it is not running and says when dev servers from an
  earlier run are still there; `pnpm dev:stop` stops those.
- **Verified:** unit and integration tests, the browser suite on desktop and phone size, a cold
  start of `pnpm dev`. The mobile app was not tried on a device.

## Weekly menu page, snacks as one choice ✅ (2026-12-24)

- **Website:** one day of one diet at a time (diet pills, day select), compact cards per meal.
- **Snacks (ADR 041):** both snacks are chosen from one list, on the website, in the customer app
  and in the mobile app; no migration.
- **Verified:** unit and integration tests; the purchase and the snack choice in a browser on
  desktop and phone size. The mobile app was not tried on a device.

## Launch delivery, new home page, English website ✅ (2026-12-24)

- **Delivery (ADR 044, `pnpm db:delivery`):** one delivery a day in Kragujevac, the evening before
  or in the morning; two circles, up to 5 km included and up to 10 km with a surcharge.
- **Website:** new home page from published data (dishes, prices, delivery, testimonials), a top bar
  with the phone and the language switch, English under `/en` (migration
  `20261225090000_testimonials_english`, `pnpm db:english`).
- **Verified:** unit and integration tests; website suite and the purchase with one delivery mode
  in a browser on desktop and phone size.
- **Open:** the support phone, real testimonials with consent, a review of
  the English texts; the customer app and the mobile app are in Serbian only; the mobile app on a device.

## Contact channels, contact form, home page in motion ✅ (2026-12-24)

- **ADR 045, migration `20261226090000_contact_channels`:** phone, Viber, WhatsApp, networks and store
  links from admin; the contact form of the website lands in the support inbox.
- **Delivery beyond 5 km:** 100 RSD per delivery, only in the quote; the website names no amount.
- **Website:** home page without boxes, a section with the mobile app, stronger contrast.
- **Food safety and allergens pages:** published text beside an example label; an overview of dishes
  by allergen (ingredients only, not a safety promise) above the policy and its draft notice.
- **Verified:** unit and integration tests; website suite and the purchase in a browser on desktop
  and phone size.
- **Open:** real contacts, store links, testimonials; the mobile app on a device.

## Setup wizard, address search, admin by topic ✅ (2026-12-24)

- **ADR 046, no migration.** Setup in six sections with a fixed step panel, foods left out grouped by
  category, search by street and number, delivery zones on the map (web and mobile app; the
  website's delivery page has the search too).
- **Admin:** nine categories, one topic per page, create and edit in dialogs.
- **Address suggestions (ADR 047, migration `20261227090000_city_streets`):** while typing, from our
  own list of streets and house numbers (`pnpm db:addresses`).
- **Open:** the mobile app on a device.
