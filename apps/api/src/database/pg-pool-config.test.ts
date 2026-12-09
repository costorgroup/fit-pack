import { describe, expect, it } from 'vitest';
import { pgPoolConfig } from './pg-pool-config.js';

const CA = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----';

describe('pgPoolConfig', () => {
  it('passes the URL through without a CA', () => {
    const url = 'postgresql://u:p@localhost:5432/db';
    expect(pgPoolConfig(url)).toEqual({ connectionString: url });
    expect(pgPoolConfig(url, null)).toEqual({ connectionString: url });
  });

  it('verifies against the CA and drops the URL SSL parameters that would override it', () => {
    const config = pgPoolConfig(
      'postgresql://doadmin:secret@db.example.com:25060/defaultdb?sslmode=require&application_name=api',
      CA,
    );
    expect(config.connectionString).toBe(
      'postgresql://doadmin:secret@db.example.com:25060/defaultdb?application_name=api',
    );
    expect(config.ssl).toEqual({ ca: CA, rejectUnauthorized: true });
  });

  it('accepts a PEM stored on one line with \\n escapes', () => {
    const config = pgPoolConfig('postgresql://u:p@h:1/d', CA.replace(/\n/g, '\\n'));
    expect(config.ssl).toEqual({ ca: CA, rejectUnauthorized: true });
  });
});
