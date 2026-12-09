// Database integrity check (spec §18, ADR 013): the invariants money and food safety rely on.
// Run after every restore drill and before go-live:  pnpm --filter @fitpack/api ops:integrity
// Uses DATABASE_URL (or the first argument). Exit code 1 when any check fails.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const envFile = resolve(import.meta.dirname, '../../../.env');
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.argv[2] ?? process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(2);
}

const CHECKS = [
  [
    'Migrations applied, none failed',
    `SELECT count(*)::int AS n FROM "_prisma_migrations" WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL`,
  ],
  [
    'No stock lot below zero',
    `SELECT count(*)::int AS n FROM (SELECT "lotId" FROM stock_movement GROUP BY "lotId" HAVING SUM(quantity) < 0) x`,
  ],
  [
    'No entitlement balance below zero',
    `SELECT count(*)::int AS n FROM (SELECT "subscriptionId" FROM entitlement_entry GROUP BY 1 HAVING SUM(quantity) < 0) x`,
  ],
  [
    'One CONSUME per meal day',
    `SELECT count(*)::int AS n FROM (SELECT "consumptionDayId" FROM entitlement_entry WHERE type = 'CONSUME' GROUP BY 1 HAVING count(*) > 1) x`,
  ],
  [
    'No customer credit below zero',
    `SELECT count(*)::int AS n FROM (SELECT "userId" FROM customer_credit_entry GROUP BY 1 HAVING SUM(amount) < 0) x`,
  ],
  [
    'Refunds never exceed money received',
    `SELECT count(*)::int AS n FROM (
     SELECT "orderId" FROM financial_ledger_entry GROUP BY 1
     HAVING SUM(CASE WHEN type IN ('REFUND','CREDIT') THEN amount ELSE 0 END) > SUM(CASE WHEN type IN ('CAPTURE','COD_COLLECTION') THEN amount ELSE 0 END)) x`,
  ],
  [
    'Paid orders have a capture or cash collection',
    `SELECT count(*)::int AS n FROM "order" o WHERE o."paymentStatus" IN ('PAID','COD_COLLECTED')
     AND NOT EXISTS (SELECT 1 FROM financial_ledger_entry l WHERE l."orderId" = o.id AND l.type IN ('CAPTURE','COD_COLLECTION'))`,
  ],
  [
    'Every delivered box was loaded and verified',
    `SELECT count(*)::int AS n FROM delivery_batch b WHERE b.status = 'DELIVERED'
     AND EXISTS (SELECT 1 FROM package_unit u WHERE u."manifestId" = b."manifestId" AND u.status NOT IN ('DELIVERED','DISCARDED'))`,
  ],
  [
    'Packed meals belong to exactly one batch and box',
    `SELECT count(*)::int AS n FROM package_unit WHERE "productionBatchId" IS NULL OR "manifestId" IS NULL`,
  ],
  [
    'Reconciled cash shifts are complete',
    `SELECT count(*)::int AS n FROM driver_cash_shift WHERE status = 'RECONCILED' AND ("countedAmount" IS NULL OR discrepancy IS NULL)`,
  ],
  [
    'Append-only triggers present',
    `SELECT (12 - count(*))::int AS n FROM pg_trigger WHERE NOT tgisinternal AND tgname IN (
     'stock_movement_append_only','quality_check_append_only','delivery_scan_append_only','delivery_temperature_append_only',
     'driver_cash_collection_append_only','customer_credit_append_only','fiscal_document_issued_lock','driver_cash_shift_lock',
     'stock_balance_non_negative','entitlement_balance_non_negative','customer_credit_non_negative','driver_cash_collection_open_shift')`,
  ],
];

const client = new pg.Client({ connectionString: url });
await client.connect();
let failed = 0;
for (const [title, sql] of CHECKS) {
  const { rows } = await client.query(sql);
  const n = rows[0].n;
  if (n > 0) failed += 1;
  console.log(`${n > 0 ? 'FAIL' : ' ok '}  ${title}${n > 0 ? ` (${n})` : ''}`);
}
const counts = await client.query(`SELECT
  (SELECT count(*) FROM "user")::int AS users, (SELECT count(*) FROM "order")::int AS orders,
  (SELECT count(*) FROM subscription)::int AS subscriptions, (SELECT count(*) FROM package_unit)::int AS meals,
  (SELECT count(*) FROM financial_ledger_entry)::int AS ledger, (SELECT count(*) FROM fiscal_document)::int AS fiscal`);
console.log('rows', counts.rows[0]);
await client.end();
process.exit(failed ? 1 : 0);
