import { describe, expect, it } from 'vitest';
import { ConfigValidationError, loadConfig } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'local-dev-only-replace-me-with-32-plus-chars',
  JWT_REFRESH_SECRET: 'local-dev-only-replace-me-with-32-plus-chars-too',
};

describe('loadConfig', () => {
  it('applies Serbian business defaults', () => {
    const config = loadConfig({ ...base });
    expect(config.timezone).toBe('Europe/Belgrade');
    expect(config.locale).toBe('sr-Latn-RS');
    expect(config.currency).toBe('RSD');
    expect(config.apiDocsEnabled).toBe(true);
  });

  it('parses the CORS allowlist', () => {
    const config = loadConfig({ ...base, CORS_ALLOWED_ORIGINS: 'http://a.test, http://b.test,' });
    expect(config.corsAllowedOrigins).toEqual(['http://a.test', 'http://b.test']);
  });

  it('lists every missing variable', () => {
    try {
      loadConfig({});
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigValidationError);
      const message = (error as Error).message;
      expect(message).toContain('DATABASE_URL');
      expect(message).toContain('JWT_ACCESS_SECRET');
    }
  });

  it('rejects providers that are not implemented', () => {
    expect(() => loadConfig({ ...base, PAYMENT_PROVIDER: 'nestpay' })).toThrow(
      /only "development" is implemented/,
    );
  });

  it('selects OSRM only with its URL', () => {
    expect(() => loadConfig({ ...base, MAPS_PROVIDER: 'osrm' })).toThrow(/OSRM_URL is required/);
    const c = loadConfig({ ...base, MAPS_PROVIDER: 'osrm', OSRM_URL: 'http://osrm:5000' });
    expect(c.providers.maps).toBe('osrm');
    expect(c.osrmUrl).toBe('http://osrm:5000');
    expect(() => loadConfig({ ...base, MAPS_PROVIDER: 'google' })).toThrow(/osrm/);
  });

  it('refuses development secrets and adapters in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' })).toThrow(
      /JWT_ACCESS_SECRET uses a development value[\s\S]*PAYMENT_PROVIDER=development is not allowed/,
    );
  });
});
