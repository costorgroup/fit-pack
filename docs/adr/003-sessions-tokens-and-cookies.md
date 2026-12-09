# ADR 003 — Sessions, tokens and cookies (browser vs mobile)

- Status: Accepted (Phase 1)
- Date: 2026-11-25

## Context

Production hosts: `fitpack.rs` (website), `app.fitpack.rs` (customer app), `admin.fitpack.rs`
(admin), `api.fitpack.rs` (API). All share the registrable domain `fitpack.rs`, so requests
between them are _same-site_ (but cross-origin). The mobile app talks to the API directly.

## Decision

**Tokens.** A short-lived access JWT (HS256, 15 min, claims `sub`, `sid`, `aud`) plus an opaque
256-bit refresh token. Only SHA-256 hashes of refresh tokens are stored (`RefreshToken`), grouped
by `UserSession` (one per device sign-in). Every refresh rotates the token. Presenting an already
rotated token more than 10 s after rotation is treated as theft: the whole session is revoked.
Within 10 s it is answered with 401 without revoking, to tolerate two tabs refreshing at once.
The session row is checked on every request, so logout and "log out everywhere" are immediate.

**Audiences.** Sessions are `CUSTOMER` (web app, mobile) or `STAFF` (admin). Staff permissions
are only granted to `STAFF` sessions; a staff member browsing the customer app has customer
rights only. Staff sessions are short (12 h refresh lifetime); customer sessions last 30 days.

**Client identification.** Every first-party client sends `x-fp-client: web | admin | mobile`.

- `web` / `admin`: tokens are set as cookies by the API: `HttpOnly`, `SameSite=Strict`,
  host-only on `api.fitpack.rs` (no `Domain` attribute, so other subdomains never receive them),
  `Secure` in production. Access cookie path `/v1`, refresh cookie path `/v1/auth`. Web and admin
  use different cookie names, so a customer and a staff login can coexist in one browser.
- `mobile`: tokens are returned in the response body and stored only in `expo-secure-store`.
  Refresh sends the refresh token in the body. Mobile never uses cookies.
- No header: bearer-only; cookies are ignored.

**CSRF.** Cookies are only read when `x-fp-client` is present. A custom header cannot be sent
cross-origin without a CORS preflight, and CORS allows only the configured origins. In addition,
unsafe methods authenticated by cookie must carry an `Origin` from the allowlist. `SameSite=Strict`
is a third layer.

**Route protection in Next.js.** Because cookies live on the API host, the Next servers cannot
read them. Private pages are protected client-side (`AuthGate` calls `GET /v1/me`), and every
piece of private data comes from the API, which enforces authorization. Private pages contain no
data in their HTML and are `noindex`.

**Passwords.** Argon2id (`@node-rs/argon2`, OWASP parameters: 19 MiB, t=2, p=1). 10–128
characters, no composition rules (NIST 800-63B). Unknown emails still run a dummy hash
verification to equalise timing.

**Enumeration and brute force.** Registration and password-reset requests always return the same
`202`; an existing account receives an informational email instead. Login failures return one
`INVALID_CREDENTIALS` code. Ten consecutive failures lock the account for 15 minutes. Auth
endpoints are rate limited per IP (in-memory now; move to Redis storage before running more than
one API instance).

**Email verification.** One token per purpose holds both a link token (for the web) and a
6-digit code (for typing on the phone), each stored hashed, valid 24 h, single use (atomic
conditional update), max 5 code attempts, 60 s resend cooldown. Paid checkout will require a
verified email (`@RequireVerifiedEmail`).

**RBAC and audit.** Roles and permissions are data (`Role`, `Permission`, `RolePermission`,
`UserRole` with optional city/kitchen scope). Staff management, role changes and session
revocations write to `AuditLog`, which a database trigger makes append-only.

## Consequences

- One code path for all clients; mobile and browser differ only in token transport.
- In development over plain HTTP on a LAN IP, `COOKIE_SECURE=false` is required.
- MFA for privileged roles is planned for Phase 7 (spec §18.1).
