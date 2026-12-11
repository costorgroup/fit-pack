# ADR 033 — Site password and admin feature switches (account sign-up)

- Status: Accepted
- Date: 2026-12-10

## Context

FitPack runs on DigitalOcean App Platform (`fitpack.rs`, `app.`, `admin.`, `api.`) before the
public launch. The owners want:

- nobody to see the websites yet;
- nobody to create an account;
- a place in the admin to turn such technical things on and off, starting with account sign-up.

The single-server setup put a password in front of the websites with Caddy. App Platform has
no such feature. Cloudflare Access would need proxied (orange cloud) records, which conflict
with App Platform's own certificates.

## Decision

### Site password (`SITE_BASIC_AUTH`)

- **Where:** each Next.js app (`web`, `app`, `admin`) has a `src/proxy.ts` (Next.js 16 proxy,
  Node.js runtime). It asks for HTTP Basic credentials on every request, static files included.
- **Value:** `SITE_BASIC_AUTH=user:password`, read at run time, never at build time. On App
  Platform it is one app-level, encrypted, `RUN_TIME` variable.
  - Unset: the check is off (local development).
  - Malformed (no user or no password, e.g. `REPLACE_ME`): the sites are locked for everyone.
    A typo never opens them.
- **Check:** `basicAuthAllows` in `@fitpack/utils`. The comparison does not stop at the first
  difference.
- **Response without the password:** `401` with `WWW-Authenticate` and `noindex`.
- **Not covered:** the API stays open. The phone app needs it, and it has its own sign-in.

### Feature switches

- **Data:** `FeatureSwitch` (migration `20261215090000_feature_switches`), one row per key with
  `isEnabled`, `updatedAt` and `updatedById`.
- **Catalog:** the keys, labels and defaults live in code (`features/catalog.ts`). A missing row
  means the default, so a new switch needs no data migration. The first key is
  `accounts.registration` (default on).
- **Admin:** **Sistem › Funkcije** (`/features`). It lists every switch with a toggle and needs a
  reason for each change.
  - API: `GET /v1/admin/settings/features` and `PUT /v1/admin/settings/features/:key`.
  - Permission `settings.features`, for the Super administrator only. The migration grants it in
    existing databases.
  - Every change is written to the audit log (`settings.feature.update`).
- **Enforcement:** switches are read on every use, so a change applies at once, without a
  deploy.

### Account sign-up off

- `POST /v1/auth/register` answers `403` with the code `REGISTRATION_CLOSED`: "Otvaranje novih
  naloga je trenutno zatvoreno." The web and phone forms show that message.
- The answer is the same whether or not the e-mail already has an account (no enumeration).
- **The apps know before showing the form:** `GET /v1/public/features` (public, `no-store`)
  returns `{ registrationEnabled }`.
  - Customer app: `/register` shows a "Otvaranje naloga je trenutno zatvoreno" page (illustration,
    "Nazad na prijavu", "Početna strana") instead of the form, and the login page hides
    "Napravi nalog". Both are rendered on the server on every request.
  - Phone app: the same screen and the same hidden link.
  - Website: "Započni" (header), "Napravi nalog" (home), "Izaberi …" (plans) and "Napravi
    plan" (weekly menu) are hidden; on the home page "Kako funkcioniše" becomes the main button.
    Cached pages refresh the switch at most every 30 seconds, so a change shows within about
    half a minute.
  - If the API cannot be asked, both apps behave as if sign-up were open; the API still refuses.
- **Still allowed:**
  - existing customers and staff sign in;
  - administrators create staff accounts;
  - signed-in customers add household profiles.

## Consequences

- At the public launch:
  - delete `SITE_BASIC_AUTH` in App Platform;
  - switch **Otvaranje naloga** on;
  - set `SITE_INDEXABLE=true` on `web`.
- Further switches (e.g. trial day, ordering) are one catalog entry plus the check where the
  feature runs.
- The single-server Caddy setup keeps its own password; `SITE_BASIC_AUTH` stays unset there.
