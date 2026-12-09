// The integration global setup exports DATABASE_URL pointing at the dedicated test database.
if (!process.env.DATABASE_URL?.includes('_test') && !process.env.TEST_DATABASE_URL) {
  throw new Error(
    'Integration tests must run against the test database (see test/global-setup.ts).',
  );
}
