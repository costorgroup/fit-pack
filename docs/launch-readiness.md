# Launch readiness checklist

Spec §26: before receiving real payments or shipping food, an accountant, a lawyer, a
food-safety (HACCP) specialist and a production operator review the process. Any open
safety-critical or payment-integrity item is a **launch blocker**. The running system checks
what it can at **Admin → Sistem → Spremnost za pokretanje** (`GET /v1/admin/system/readiness`);
this document adds the items only people can confirm.

Status as of 2026-11-26 (development). ✅ done and verified · ⛔ blocker (owner) · ☐ manual
check before go-live.

## Product flow (built and tested)

| Item                                                                | Status | Evidence                                  |
| ------------------------------------------------------------------- | ------ | ----------------------------------------- |
| Verified customer → safe eligible plan → quote → payment/COD        | ✅     | checkout.int, pricing.int, e2e journey    |
| Immutable consumption days, cutoffs, locks                          | ✅     | checkout.int (cutoff engine, lock job)    |
| Ingredients, procurement, stock reservation, production, QC, labels | ✅     | kitchen.int                               |
| Physical shipments by mode, two-hour windows, routes, driver, COD   | ✅     | delivery.int                              |
| Refunds, credit, fiscal queue, reconciliation                       | ✅     | phase7.int                                |
| Pilot simulation: 16 customers, exceptions, everything reconciles   | ✅     | pilot.int                                 |
| Data invariants (stock, entitlements, credit, refunds, append-only) | ✅     | `ops:integrity` on dev and test databases |

## Integrations (all development adapters today)

| Item                                                                                                                       | Status | Owner                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card + IPS acquirer (payments and refunds API)                                                                             | ⛔     | Business — contract, sandbox, adapter on `IPaymentProvider`                                                                                                                                                          |
| ESIR / e-fiscalization provider + advance/final/refund scheme                                                              | ⛔     | Accountant + provider — adapter on `IFiscalProvider`                                                                                                                                                                 |
| Transactional e-mail provider (SPF/DKIM/DMARC)                                                                             | ☐      | Business + Tech — SMTP adapter, Reply-To and one-click unsubscribe ready (ADR 031); set up Resend (Pro at launch) and Cloudflare Email Routing with the DNS records per `docs/ops-runbooks/email-setup.md` (ADR 034) |
| Maps: road-time matrix                                                                                                     | ⛔     | Tech — OSRM adapter exists (ADR 015): host OSRM with the Serbia extract, set `MAPS_PROVIDER=osrm`; a traffic-aware provider needs a contract                                                                         |
| Push: EAS project, APNs key and FCM credentials; `PUSH_PROVIDER=expo` (+ `EXPO_ACCESS_TOKEN`), verify on staging (ADR 021) | ☐      | Business + Tech — Expo adapter exists, not yet tried against Expo                                                                                                                                                    |
| SMS (optional for pilot)                                                                                                   | ☐      | Business                                                                                                                                                                                                             |

## Legal, tax and food safety

| Item                                                                                                   | Status | Owner                      |
| ------------------------------------------------------------------------------------------------------ | ------ | -------------------------- |
| Terms of use, privacy and cookie policy published as legal documents with review (ADR 037)             | ⛔     | Lawyer                     |
| Cookie registry classification reviewed; first consent revision published (ADR 037)                    | ⛔     | Lawyer                     |
| Treatment of customers who decline updated terms (existing subscriptions, refunds) (ADR 037)           | ⛔     | Lawyer                     |
| Terms of sale (checkout), allergen policy, complaints — reviewed and recorded in admin                 | ⛔     | Lawyer                     |
| Retention periods for anonymised accounts' orders, payments, fiscal and food-safety records            | ⛔     | Lawyer                     |
| Consent text for body data (nutrition profile, ADR 018) and its legal basis                            | ⛔     | Lawyer                     |
| Allergen review of every real ingredient (unreviewed ones block recipe approval, ADR 017)              | ⛔     | Food technologist          |
| VAT rates in price books, advance/final receipts, credit (voucher) treatment                           | ⛔     | Accountant                 |
| One card payment for several household orders, one advance receipt per order (ADR 019)                 | ⛔     | Accountant                 |
| Data about a household member entered by someone else; takeover invite text, adults only (ADR 019/020) | ⛔     | Lawyer                     |
| Kitchen safety status APPROVED; HACCP plan                                                             | ⛔     | HACCP specialist           |
| Validated holding times per recipe (replace DEMO evidence)                                             | ⛔     | HACCP specialist           |
| Kitchen allergen matrix with evidence (replace DEMO)                                                   | ⛔     | HACCP specialist           |
| Label text (allergens, use-by, storage) per Serbian food labelling rules                               | ⛔     | Food technologist / lawyer |
| Van temperature limits and cold-chain procedure                                                        | ⛔     | HACCP specialist           |
| About page with real company details                                                                   | ☐      | Owner                      |

## Data

| Item                                                                                          | Status | Owner                  |
| --------------------------------------------------------------------------------------------- | ------ | ---------------------- |
| Production database without demo seed; real kitchen, zones (polygons), windows, menus, prices | ⛔     | Operations             |
| Supplier prices, pack sizes, minimum orders, lead times                                       | ⛔     | Procurement            |
| Support e-mail/phone in brand settings; store links only when listings are live               | ☐      | Operations / Marketing |

## Security and operations

| Item                                                                                | Status                     | Owner / how                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `STAFF_MFA_REQUIRED=true`; every staff member enrolled                              | ⛔ until production config | Tech — readiness page shows enrolled/total                                                                                                                                                     |
| Production secrets (JWT, webhook, MFA key) generated and stored in a secret manager | ☐                          | Tech — config refuses development values                                                                                                                                                       |
| `METRICS_TOKEN` set; alerts per docs/ops-runbooks/monitoring-alerting.md            | ☐                          | Tech                                                                                                                                                                                           |
| Daily encrypted off-site backups; monthly restore drill recorded below              | ☐                          | Tech — docs/ops-runbooks/backup-restore.md                                                                                                                                                     |
| Load test on staging (p95 < 300 ms public endpoints)                                | ☐                          | Tech — `ops:load-test`; dev single instance: 326 req/s, p95 84 ms, 0 errors (2026-11-26)                                                                                                       |
| Dependency audit reviewed                                                           | ☐                          | Tech — 2026-11-26: 3 transitive findings in tooling (effect via Prisma CLI config; glob/minimatch via Expo CLI/jest), none in API request handling; upgrade with the next Prisma/Expo releases |
| External penetration test / security review of auth, payments, admin                | ☐                          | Business — before scaling past the pilot                                                                                                                                                       |
| Redis + BullMQ for jobs when running more than one API instance                     | ☐                          | Tech — in-process jobs are single-instance safe only                                                                                                                                           |
| Incident and pilot runbooks read by the operators                                   | ☐                          | Operations                                                                                                                                                                                     |

Restore drills: _date — result — who_ (fill in).
