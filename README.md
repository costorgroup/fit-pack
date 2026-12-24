# FitPack — meal subscription & delivery platform

Monorepo for the planned-meal subscription service launching in Kragujevac, Serbia. The product
and engineering specification is the source of truth; progress is tracked in
[docs/implementation-status.md](docs/implementation-status.md).

| App                      | Path          | Dev URL                                 |
| ------------------------ | ------------- | --------------------------------------- |
| API (NestJS)             | `apps/api`    | http://localhost:4000 (docs at `/docs`) |
| Marketing website        | `apps/web`    | http://localhost:3000                   |
| Customer web app         | `apps/app`    | http://localhost:3001                   |
| Admin / kitchen / driver | `apps/admin`  | http://localhost:3002                   |
| Mobile (Expo)            | `apps/mobile` | Expo dev server                         |

## Requirements

- Node.js 24 (`.nvmrc`) and pnpm 12 (`corepack enable` or the version in `packageManager`)
- PostgreSQL 17 and Redis 7, via **either** Docker (`pnpm db:up`) **or** the Docker-free
  PostgreSQL runner (`pnpm db:up:native`; runs real Postgres 17 binaries, no Redis)
- For native builds: Xcode (iOS) and/or Android Studio, or EAS Build

## Getting started

```bash
cp .env.example .env
pnpm install
pnpm db:up            # or, without Docker: pnpm db:up:native  (keep it running)
pnpm db:migrate:deploy
pnpm db:seed
pnpm dev              # local database if needed + API + web (website) + app + admin (+ Expo)
pnpm dev:stop         # stops dev servers left over from an earlier run
```

## See it running (Phase 7)

1. Start the database (`pnpm db:up:native` or `pnpm db:up`), then `pnpm db:migrate:deploy && pnpm db:seed`.
2. `pnpm dev` and open:
   - Customer app: http://localhost:3001 — register, then find the 6-digit code in the admin
     **Razvojno sanduče** page (or in `.local/mail/`, or the API log).
   - Admin: http://localhost:3002 — demo staff accounts below.
   - Website: http://localhost:3000 · API docs: http://localhost:4000/docs
   - Component gallery (development only): http://localhost:3001/ui-kit — every web UI
     primitive in light and dark mode. On the phone: Profil → "UI komponente (razvoj)".
3. Demo accounts (development seed only), password `FitPack-dev-2026!` (`SEED_DEV_PASSWORD`):

   | Email                    | Role                |
   | ------------------------ | ------------------- |
   | `admin@fitpack.test`     | Super administrator |
   | `operacije@fitpack.test` | Operations manager  |
   | `kuhinja@fitpack.test`   | Kitchen manager     |
   | `podrska@fitpack.test`   | Support             |
   | `vozac@fitpack.test`     | Driver              |
   | `dispecer@fitpack.test`  | Dispatcher          |
   | `kupac@fitpack.test`     | Customer            |

   The seeded "DEMO zona — centar" covers central Kragujevac; pins outside it are refused.

   A database without any demo data: `pnpm db:setup` on a new, empty database (ADR 048).

4. Catalog (admin → Katalog / Nabavka): demo ingredients, suppliers and three approved demo
   recipes with live cost, nutrition and allergens. Open **Recepti → Piletina, kinoa i
   avokado → v1**, or create a recipe and take it through draft → review → approval
   (`kuhinja@fitpack.test` can approve; `podrska@fitpack.test` cannot see the catalog).

5. Plans and prices (Phase 3): register a customer and go through the 9-step wizard to a
   server quote (try promo `PROBA10`, or declare a milk allergy to see meals blocked through
   the yogurt sauce sub-recipe; nuts are "not controlled" in the demo kitchen and block
   checkout). Then open **Meni** in the app. In admin: **Cenovnici** (margins per price,
   guarded publishing), **Meniji**, **Unakrsni kontakt**, **Načini dostave**, **Periodi i
   termini**, **Paketi**, **Programi ishrane**, **Troškovi i marže**, **Promocije**. Website: `/pricing`, `/weekly-menu`.
   Already seeded? Run `pnpm db:migrate:deploy && pnpm db:seed` again — the seed is idempotent
   and adds the demo data of each phase.

6. Checkout and calendar (Phase 4): after the review step choose **Platna kartica** (or IPS):
   the development payment page simulates the bank — no money moves. Cash on delivery is
   offered for packages up to 5 days. Then open **Kalendar**: choose meals before each day's
   cutoff, pause a day (it moves to the end), or send a change request after the cutoff. In
   admin: **Porudžbine**, **Pretplate**, **Zahtevi za izmenu**, **Načini plaćanja**, **Rokovi za
   izmene**, **Neradni dani**. Days lock automatically at their cutoff (in-process job, `JOBS_ENABLED`).

7. Kitchen (Phase 5), in admin: **Proizvodnja** — pick the dispatch date, see what blocks the
   lock, then lock it; **Trebovanje** — compute a requisition (pack-rounded), approve it into
   purchase orders, mark them sent and receive goods into lots; **Smena (serije)** — issue
   stock, complete, record checks, approve and pack; **Pakovanje** — scan meal codes into each
   box and print labels; **Zalihe** and **Sledljivost** for lots and recalls. Seeded demo days
   lock two days before at 14:00; to try it today run
   `pnpm --filter @fitpack/api demo:cutoff` (development only) and wait a minute. Batches
   cannot start earlier than the validated holding time allows (the screen shows the
   earliest start).

8. Dispatch and delivery (Phase 6), in admin: **Dostave** — "Pripremi pošiljke" builds one box
   per customer, day and window (ready once verified at packing), with failed deliveries and
   the daily report; **Rute** — tick the drivers working that day and plan (addresses are split
   by neighbourhood, ADR 027), see each route on the map, move a customer to another driver
   ("Drugi vozač"), assign driver and refrigerated van; **Vozači** — drivers with their 30-day
   averages; **Vozila** and **Gotovina vozača** — vans and cash reconciliation. Sign in as `vozac@fitpack.test` on a
   phone for **Današnja ruta** (map and navigation through the whole route, scan meals into
   the van, cargo temperature, stops, cash, "Dostavljeno" / "Nije dostavljeno" with
   confirmation) and **Predaja gotovine**. To give that driver routes for today, run
   `pnpm --filter @fitpack/api demo:driver-routes` (development only; optional date and driver
   e-mail). Every staff member manages their profile, password and devices under **Moj nalog**. Routes start only on their
   dispatch date: to rehearse a future day in development set `DEV_CLOCK_OFFSET_MINUTES`
   (e.g. `4320` = 3 days) in `.env`, restart the API, and set it back to `0` afterwards. Customers
   see progress under **Dostave** (web and mobile).

9. Launch readiness (Phase 7), in admin: **Analitika** (period vs previous), **Plaćanja i
   usaglašavanje**, **Fiskalizacija** (development receipts `DEV-…`), refunds on an order
   (**Porudžbine → order → Povraćaji i kredit**), the **Sajt** category (pages, legal texts with
   review, FAQ, testimonials, contacts — rendered on the website), **Zahtevi za privatnost**, **Spremnost**
   (what blocks launch) and **Bezbednost naloga** (two-factor sign-in with an
   authenticator app). Customers: **Profil** → notifications, download my data, delete account.
   Operations: `pnpm --filter @fitpack/api ops:integrity`, `ops:load-test`, `ops:backup`,
   `ops:restore-drill` (see docs/ops-runbooks/) and the checklist in docs/launch-readiness.md.

10. Multi-city (Phase 8), in admin: **Sistem → Gradovi** — pick **Kraljevo (DEMO)** to see a
    second city set up entirely here. It shows the launch checklist, the area, the zone
    polygon, two kitchens with daily capacity and priorities, and safety approval. Use **Novi
    grad** to start another city; it stays hidden from customers until its checklist passes.
    **Kuhinja → Opterećenje** shows planned meals vs capacity per kitchen and day. On
    the website, **Cene** and **Nedeljni meni** have a city switcher (`?grad=kraljevo`). To hide
    the demo city, open it and choose **Sakrij grad od kupaca**.

11. Routing and live ETA (Phase 8), in admin **Rute**:
    - Turn on **Spoji preklapajuće termine** before **Napravi rute** to put 18–20 and 19–21 in
      one van. For example, pick DEMO kuhinja Kraljevo and 29.11. to see a planned combined
      route.
    - While a route runs, the stops show live estimates, late badges and the projected finish.
      **Preračunaj redosled** (and **Preračunaj redosled preostalih** on the driver's phone
      screen) reorders what is left.
    - Customers see an arrival range in **Dostave** and get one "Dostava je na putu" e-mail.
    - For road times, run OSRM and set `MAPS_PROVIDER=osrm` and `OSRM_URL` (ADR 015).
    - Address suggestions on the customer maps need `pnpm db:addresses` once (ADR 047).

### On your phone (Expo Go)

1. Install **Expo Go** from the App Store / Google Play (it must support SDK 58).
2. Put the phone on the same Wi-Fi as the computer. In `.env`, set
   `EXPO_PUBLIC_API_URL=http://<computer LAN IP>:4000/v1` (`ipconfig getifaddr en0`).
3. Run the API (`pnpm --filter @fitpack/api dev`) and `pnpm --filter @fitpack/mobile dev`,
   then scan the QR code. If macOS asks to allow incoming connections for `node`, allow it.
4. Expo Go cannot receive push notifications; those need a development build later.

## Private staging server

To put FitPack online for yourself only (password in front of the websites, simulated payments,
no e-mail to real people), follow `docs/ops-runbooks/staging-deploy.md`. The files are in
`infra/deploy/`: Dockerfiles, Compose, Caddy (HTTPS + password) and the deploy, backup and server
setup scripts.

To run it on DigitalOcean instead (App Platform, Managed PostgreSQL, a Valkey droplet, deploy on
every push to `master`), follow `docs/ops-runbooks/digitalocean-deploy.md` with `.do/app.yaml`.

## Commands

| Command                                              | What it does                                                            |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`                                           | Run every app in watch mode                                             |
| `pnpm build`                                         | Build all apps (mobile: Metro export of iOS/Android bundles)            |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check` | Static checks (zero warnings allowed)                                   |
| `pnpm test`                                          | Unit and component tests (Vitest, jest-expo)                            |
| `pnpm test:integration`                              | API tests against the database in `DATABASE_URL`                        |
| `pnpm --filter @fitpack/e2e test:e2e`                | Playwright smoke tests (run `pnpm build` and start the API first)       |
| `pnpm db:migrate`                                    | Create/apply a development migration (`prisma migrate dev`)             |
| `pnpm db:migrate:deploy`                             | Apply committed migrations (CI, staging, production)                    |
| `pnpm db:seed`                                       | Idempotent development seed (refuses `NODE_ENV=production`)             |
| `pnpm db:menu`                                       | Installs the real menu and retires the demo one (ADR 039); repeatable   |
| `pnpm db:prices`                                     | Publishes the price list for Kragujevac (ADR 040); once                 |
| `pnpm db:delivery`                                   | Zones up to 5 and 10 km, delivery times (ADR 044); repeatable           |
| `pnpm db:english`                                    | Fills missing English texts of the website (ADR 044); repeatable        |
| `pnpm db:addresses`                                  | Streets and house numbers for address suggestions (ADR 047); repeatable |
| `pnpm api:generate`                                  | Export the OpenAPI document and regenerate `@fitpack/api-client`        |

After changing API DTOs or routes, run `pnpm api:generate` and commit the result. CI fails if the
generated client is out of date.

## Database workflow

- Edit `apps/api/prisma/schema.prisma`, then `pnpm db:migrate --name <change>`.
- Never edit a migration that has been applied anywhere shared; add a new one.
- Constraints Prisma cannot express (e.g. `CHECK`) go into the migration SQL.
- Prisma 7 does not read `.env` on its own; `apps/api/prisma.config.ts` loads the root `.env`.
- `prisma migrate dev` is interactive; in scripts use `--create-only` and `migrate deploy`.
- Indexes Prisma cannot express must still be declared in `schema.prisma` (e.g. `@@unique`) or
  later migrations will try to drop them as drift; see `user_role_scope_unique`.

## Mobile

- Set `EXPO_PUBLIC_API_URL` to an address your phone can reach (your LAN IP or an HTTPS tunnel);
  `localhost` on a device is the device itself.
- `APP_VARIANT=development|staging|production` selects the app name and bundle id suffix
  (`app.config.ts`). Set `APP_BUNDLE_ID_BASE` to the registered identifier before store builds.
- Push notifications need development builds with FCM/APNs credentials. Expo Go is not enough.
- Native run: `pnpm --filter @fitpack/mobile ios` or `android` (requires Xcode/Android SDK).

## Conventions

- Components live in `components/{ui,custom}/<kebab-name>/` with `index.tsx`, `types.ts`
  (`T`-prefixed types), `styles.ts` (`S`-prefixed Emotion components) and optional `data.ts`.
- Styling is Emotion only; colors always come from theme tokens. See
  [ADR 001](docs/adr/001-emotion-with-next-app-router.md) and
  [ADR 002](docs/adr/002-emotion-native-with-expo.md).
- Money is handled as decimal strings and server-side decimals; never JavaScript floats.
- API errors: `{ statusCode, code, message (sr-Latn), fieldErrors?, requestId }`.

## Known limitations

See [docs/implementation-status.md](docs/implementation-status.md). Notably: no payment, fiscal,
SMS, email or maps provider is integrated. Only explicitly named `development` adapters are
allowed, and production configuration rejects them.
