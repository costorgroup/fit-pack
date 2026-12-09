# Backup and restore

## What is backed up

The PostgreSQL database is the whole business state (orders, ledgers, stock, production, fiscal
queue, content). Uploaded files do not exist yet. Redis holds nothing that must survive.

## Daily backup

```sh
pnpm --filter @fitpack/api ops:backup /var/backups/fitpack   # pg_dump --format=custom
```

- Needs the PostgreSQL 17 client tools on the machine running it.
- Run daily from cron/CI with the production `DATABASE_URL` (read-only role is enough).
- Encrypt and copy off-site (e.g. `age`/`gpg` + object storage with versioning); keep 30 daily
  and 12 monthly copies — confirm the periods with the lawyer (financial records).
- Managed PostgreSQL with point-in-time recovery is preferred for production; keep the logical
  dump as a second, provider-independent copy.

## Monthly restore drill (required)

```sh
pnpm --filter @fitpack/api ops:restore-drill /var/backups/fitpack/fitpack-<date>.dump
```

The drill restores into a new scratch database (never the live one), runs the integrity check
and drops the scratch database. Record date, duration and result in
`docs/launch-readiness.md`. A failed drill is an incident.

## Integrity check

```sh
pnpm --filter @fitpack/api ops:integrity            # current DATABASE_URL
node apps/api/ops/integrity-check.mjs <database-url>
```

Checks migrations, non-negative stock/entitlements/credit, one CONSUME per day, refunds ≤
money received, paid orders have money in the ledger, delivered boxes have delivered units,
reconciled shifts are complete, and that all append-only/balance triggers exist.

## Restoring production

1. Stop the API (prevent writes) and announce maintenance.
2. Restore the chosen dump into a new database; run the integrity check.
3. Point `DATABASE_URL` to it, run `prisma migrate deploy` (no-op if current), start the API.
4. Reconcile the gap: payments/webhooks after the dump time (provider dashboard), fiscal
   receipts issued after it (ESIR portal), deliveries and cash of that day (driver shifts).
