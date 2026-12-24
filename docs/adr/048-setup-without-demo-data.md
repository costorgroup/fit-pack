# ADR 048 — A new database without demo data

- Status: Accepted
- Date: 2026-12-24

## Decision

- **`pnpm db:setup`** fills a new, empty database: migrations, roles and permissions, Kragujevac with
  one kitchen, delivery modes, payment methods, change deadlines, storage locations, website texts,
  the cookie registry, then `db:menu`, `db:prices`, `db:delivery`, `db:english`, `db:addresses`, and
  one super administrator with the e-mail and password given at the start.
- **Why not clean up a used database:** approved recipes, published menus and price books, orders and
  stock movements are locked for traceability. Deleting the demo rows would mean switching that off.
- **Refuses a database in use:** any account, or a kitchen it did not make, stops it before anything
  changes. The administrator is created near the end, so a setup that stopped earlier can be repeated.
- **Nothing pretends to be real:** no demo accounts, stock, vans, promotions or testimonials. The
  kitchen starts as _not approved_, so nobody can order until someone with that permission approves
  it. Allergen and holding-time evidence of the menu keeps the word DEMO until it is confirmed
  (ADR 039).
- `pnpm db:seed` stays for development and tests. Both share `prisma/setup/base.ts` and the reference
  parts of the `seed-*.ts` files. All scripts connect through `prisma/script-client.ts`, which reads
  `.env` and verifies a managed database against its CA.
- `db:menu` now installs the menu in every active kitchen of an active city, whatever its name.
