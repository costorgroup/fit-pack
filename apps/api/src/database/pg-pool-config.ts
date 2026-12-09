import type { PoolConfig } from 'pg';

/** URL parameters node-postgres turns into its own `ssl` object, overriding an explicit one. */
const SSL_URL_PARAMS = ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat'];

/**
 * node-postgres options for the Prisma adapter.
 *
 * Managed PostgreSQL (DigitalOcean) signs its certificate with its own CA, which Node does not
 * trust, and node-postgres treats `sslmode=require` as `verify-full`. With `caCert` set, the
 * connection is verified against that CA (and the host name), and the URL's SSL parameters are
 * removed because node-postgres would let them replace the explicit `ssl` option.
 * `\n` escapes are accepted for platforms that store the PEM on one line.
 */
export const pgPoolConfig = (databaseUrl: string, caCert?: string | null): PoolConfig => {
  if (!caCert) return { connectionString: databaseUrl };
  const url = new URL(databaseUrl);
  for (const param of SSL_URL_PARAMS) url.searchParams.delete(param);
  return {
    connectionString: url.toString(),
    ssl: { ca: caCert.replace(/\\n/g, '\n'), rejectUnauthorized: true },
  };
};
