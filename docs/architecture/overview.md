# Architecture overview (Phase 0)

## Workspaces

| Workspace             | Purpose                                                         | Runtime                           |
| --------------------- | --------------------------------------------------------------- | --------------------------------- |
| `apps/api`            | NestJS 12 modular monolith, REST `/v1`, OpenAPI at `/docs`      | Node 24, ESM, compiled with `tsc` |
| `apps/web`            | Public marketing site (SEO, ISR)                                | Next.js 16 App Router, :3000      |
| `apps/app`            | Customer web app (noindex)                                      | Next.js 16 App Router, :3001      |
| `apps/admin`          | Staff, kitchen and driver portals (noindex)                     | Next.js 16 App Router, :3002      |
| `apps/mobile`         | Customer iOS/Android app                                        | Expo SDK 58, Expo Router          |
| `packages/theme`      | Tokens, accessible palette generator, web/native theme builders | TS source                         |
| `packages/ui-web`     | Emotion DOM components + Next providers                         | TS source (`transpilePackages`)   |
| `packages/ui-native`  | Emotion Native components + theme provider                      | TS source (Metro)                 |
| `packages/api-client` | OpenAPI-generated types + `openapi-fetch` client                | TS source                         |
| `packages/contracts`  | Shared enums and the error envelope type                        | TS source                         |
| `packages/i18n`       | Typed `sr-Latn-RS` messages                                     | TS source                         |
| `packages/utils`      | Pure helpers (exact-decimal RSD formatting)                     | TS source                         |
| `packages/emails`     | Escaped transactional email layout                              | TS source                         |
| `packages/config`     | TS and ESLint presets                                           | config                            |
| `e2e`                 | Playwright smoke tests across the three Next apps               | test only                         |

Shared packages are consumed as TypeScript source by bundlers (Next, Metro, Vitest). The API does
not import them at runtime: its contract reaches clients through the generated OpenAPI document.

## Request pipeline (API)

`request-id` middleware → helmet → CORS allowlist → URI versioning (`/v1`) → global `AuthGuard`
(deny by default; `@Public()` opts out) → `ValidationPipe` (whitelist, forbid unknown fields,
`422 VALIDATION_FAILED` with `fieldErrors`) → controller → `AllExceptionsFilter` (stable `code`,
Serbian message, `requestId`; never leaks internals).

## Authentication (ADR 003)

`AuthGuard` verifies a bearer token or the client's access cookie (`x-fp-client: web|admin`),
checks the session row on every request, and grants permissions only to STAFF sessions.
`@Public()`, `@StaffOnly()`, `@RequirePermissions()`, `@RequireVerifiedEmail()` and
`@AuthRateLimit()` declare route policy. Clients share `createApiClient` (refresh-once-and-retry).

## Modules (Phase 1)

`auth`, `users` (`/me`), `addresses`, `onboarding`, `geography` (cities, serviceability),
`admin` (dashboard summary, roles, staff, customers, audit), `audit`, `email` (outbox +
dispatcher), `dev-mailbox` (development only), `health`, `theme-settings`.

## Data

- PostgreSQL 17 via Prisma 7 (`prisma-client` generator, ESM output in `src/generated`, driver
  adapter `@prisma/adapter-pg`). Configuration in `apps/api/prisma.config.ts`.
- Invariants Prisma cannot express are added as SQL in migrations (e.g. the accent hex `CHECK`).
- Redis is connected lazily; the API keeps serving and reports `degraded` if it is down.
  BullMQ queues arrive with the first background job (Phase 1 email).

## Configuration

`apps/api/src/config/env.ts` validates the environment at startup and lists every problem.
Production refuses development secrets and `development` provider adapters. Only implemented
providers can be selected.
