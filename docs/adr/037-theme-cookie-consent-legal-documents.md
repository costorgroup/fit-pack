# ADR 037 — Theme preference, cookie consent and legal documents

- Status: Accepted (theme part refines ADR 006/016; legal texts move out of the CMS of ADR 013)
- Date: 2026-12-17

## Context

The website footer had a Light / Dark / System segmented control. The preference lived in
`localStorage`, so React first rendered "system" and then corrected itself. Icons in the
dashboard rail and auth screens flipped after hydration, and other tabs never followed. There
was no cookie consent and no legal document versioning. Terms, privacy and cookies were CMS
pages, and registration stored only `termsAcceptedAt` with a hard-coded `TERMS_VERSION`.

An audit of the code (2026-12-17) found **no analytics, advertising, tag manager, pixel or
other optional third-party technology** in any app. All storage is strictly necessary:

- the API's HttpOnly auth cookies (`fp_at`, `fp_rt`, `fp_admin_*`)
- the theme preference and the consent decision
- the household person choice and dismissed announcements (`localStorage`)
- the mobile secure session, theme, push and announcement keys

## Decision

### Theme

- The preference (`light` | `dark` | `system`, default `system`) is a first-party cookie
  `fp-theme`. It is host-only (each of fitpack.rs, app. and admin. keeps its own), lasts 12
  months, uses `SameSite=Lax`, and is classified as strictly necessary because the visitor chose
  it. The render-blocking head script reads it, moves an old `localStorage` value into it once,
  and sets `data-theme` (explicit choices only) plus `data-theme-preference` (always) before
  first paint.
- `ThemeModeProvider` is an external store (`useSyncExternalStore`). It exposes `mode` (the
  preference) and `resolvedMode` (follows `prefers-color-scheme` live). Other tabs of the same
  origin follow through `BroadcastChannel`, and a tab re-reads the cookie when it becomes
  visible.
- `ThemeModeIcon` renders sun, moon and monitor icons and shows the right one through CSS on
  `data-theme-preference`. The icon is correct in server HTML and never flips. A CSS gotcha:
  use `html[...] &`, not `:root[...] &`, because stylis treats a leading colon as the
  component's own pseudo-class.
- The website footer now has `ThemeButton` (icon-only, opens the same `ThemeModal` as the app
  and admin) plus `CookieSettingsButton`. The account-level sync of ADR 016 (`/v1/me`
  `themeMode`) is unchanged. Native apps keep their settings page.

### Cookie consent

- Data model:
  - `CookieCategory`: stable `key` matching `^[a-z][a-z0-9_]{1,39}$`, never reused. `necessary`
    is the only required category, enforced by a CHECK.
  - `CookieDefinition`: the registry, documentation only, nothing executes.
  - `CookieConsentRevision`: an immutable published snapshot plus `categoryVersions` (trigger).
  - `CookieConsentReceipt`: append-only (trigger), holding a random `consentId`, the revision,
    the application, the decision and the per-category choices. It stores **no** user, IP
    address or user agent.
- **Draft → publish.** Edits to categories or the registry change nothing for visitors. Publishing
  takes an advisory lock, diffs the working set against the last snapshot, and writes a new
  revision. Optimistic `expectedNumber` and "no changes" both answer 409.
- **Material changes** are detected per optional category: a new entry, or a change of
  provider, party, technology, integration key, domain or duration, or new applications. Such a
  change raises that category's consent version. The admin may mark other categories as
  material; wording-only edits are not material by default. Clients drop a stored _grant_ whose
  version differs and ask again. A stored _refusal_ stays a refusal whatever the version, and is
  never converted to a grant.
- **Per application.** `GET /v1/privacy/cookies/configuration?app=WEBSITE|APP|ADMIN|MOBILE`
  returns the necessary category plus only those optional categories that have an entry used by
  that application. Cookies of the API host are listed for the three browser apps. There is no
  banner when nothing optional is offered, which is the case today.
- **Client** (`@fitpack/contracts` `evaluateConsent`, ui-web `CookieConsentProvider`): fail-closed
  evaluation. Missing, malformed, expired (12 months) or outdated decisions, an unreachable
  configuration and network errors all mean necessary-only.
  - Grants take effect only after the server confirms the receipt.
  - Refusals and withdrawals take effect immediately: the cookie is written with a pending
    flag and retried on a later visit.
  - The decision is the first-party cookie `fp-consent` (host-only, 12 months).
- **Enforcement**: `TConsentIntegration` adapters are code-defined (`key`, `category`,
  idempotent `enable`, `disable`, `cleanup`, `reloadOnRevoke`). The API accepts an
  `integrationKey` only from `KNOWN_INTEGRATION_KEYS`, which is empty, so admins can never inject
  code. On withdrawal the provider disables the adapter and deletes the first-party cookies and
  web storage that JavaScript can reach. HttpOnly and third-party cookies are out of reach.
- **UI**: `CookieConsentBanner` is non-blocking, has no close button, and gives "Samo neophodni"
  and "Prihvati sve" equal weight. `CookiePreferencesModal` reuses `Modal`, opens with the saved
  choices, discards unsaved edits on close, and lists entries per category through
  `CookieCategoryList`.
- **Retention**: receipts are deleted `CONSENT_RECEIPT_RETENTION_DAYS` (default 1095) after
  their decision expired, by a 6-hourly job.

### Legal documents

- **Versions**: `LegalDocumentVersion` covers terms, privacy policy and cookie policy, per
  `jurisdiction` (server config `LEGAL_JURISDICTION`, default `RS`) and locale. Statuses are
  DRAFT, ACTIVE, SUPERSEDED and DISCARDED. A partial unique index allows one ACTIVE version per
  type and scope.
  - A trigger makes published versions immutable: only ACTIVE → SUPERSEDED is allowed, and they
    cannot be deleted.
  - Publishing is a transaction under an advisory lock that optionally checks
    `expectedActiveId`, so two concurrent publications produce exactly one winner (409 for the
    other).
  - Activation is immediate (`effectiveAt` equals `publishedAt`); no scheduling is offered.
  - `contentHash` (SHA-256 of title and body) is fixed at publication. Content is the safe
    Markdown subset; raw HTML and non-https, mailto or path links are refused.
- **Evidence**: `UserLegalAcceptance` is append-only, unique on user + version + action. Terms
  are **ACCEPTED**; the privacy policy is **ACKNOWLEDGED** (never a GDPR consent). The cookie
  policy is information only. Each record keeps the context (REGISTRATION/REVIEW), the client,
  the locale and the content hash.
- **Requirements**: `requiresReview` on a version means everyone must confirm that exact
  version. Otherwise a record for any version back to the last `requiresReview` version still
  counts, so non-material corrections do not block anyone. Users without a verifiable record,
  such as pre-existing accounts, are asked. No acceptance is ever inferred or backfilled.
- **Registration** sends `legalAcceptances` (the exact versions shown), validated before any
  account lookup so it stays enumeration-safe.
  - A version replaced meanwhile answers 409 `LEGAL_VERSION_STALE`.
  - In production, sign-up is refused with 503 `LEGAL_DOCUMENTS_UNAVAILABLE` while terms or the
    privacy policy have no active version. Outside production it proceeds without records.
- **Gate**: the global `AuthGuard` calls `LegalService.assertAccepted` for CUSTOMER sessions on
  every route without `@AllowWithoutLegalAcceptance()`, answering 403
  `LEGAL_ACCEPTANCE_REQUIRED`. It checks the signed-in account, never a household member it acts
  for. Staff are never gated. Requirements are cached for 15 s and invalidated at once by a
  publication on the same instance. An "up to date" result per user is cached by requirement
  fingerprint; this is safe because records are append-only.
  - Allowed while outstanding: `/v1/me` (account, sessions), logout-all, change-password,
    privacy rights (export, deletion request, notification preferences), support, billing
    history (`me/orders`, `me/credit`), the plan overview, change requests (cancellation),
    notifications, push devices, and `/v1/legal/*`.
- **Clients**:
  - Web (`LegalGate` in `AuthGate`) and mobile (`LegalGateHost`) show a non-dismissible review.
    It has separate checkboxes, the change summary, the full text and sign-out, and unlocks only
    on the server's answer.
  - An API 403 with that code triggers a re-check; mobile also re-checks on foreground.
  - On web, /support, /billing and /profile/privacy stay usable with a reminder.
  - Public pages `/terms`, `/privacy` and `/cookies` show the active version or an explicit "not
    published" message. Every published version is at `/legal/{slug}/versions[/{id}]`. Redirects
    cover `/terms-and-conditions`, `/privacy-policy` and `/cookie-policy`.
- **Migration**: the CMS pages `terms`, `privacy` and `cookies` were copied into **unpublished**
  drafts with provenance. Nothing is published and nobody is marked as accepted. The CMS keeps
  the allergen and complaints pages.

### Permissions

- `legal.manage`: drafts, categories and registry (SUPER_ADMIN, CONTENT_EDITOR).
- `legal.publish`: publishing documents and consent revisions (SUPER_ADMIN only).
- Admins see completion and decision counts only; no individual receipts or acceptances are
  exposed.

## Consequences

- Each origin asks separately. Consent is never synchronized to the account or across devices.
- Native apps have no browser cookies and no tracking SDK. The privacy settings list what the
  phone stores and would show switches only if a MOBILE optional category were published. App
  Tracking Transparency is not needed until an SDK tracks across other companies' apps.
- Order-level "terms of sale" acceptance at checkout (`SALES_TERMS_VERSION`) is unchanged.
- Household claim accounts (ADR 020) confirm the documents at their first sign-in through the
  gate, not in the claim form.
- Production must publish lawyer-approved terms and privacy policy and review the cookie
  registry before launch. The readiness page lists both as blockers.
