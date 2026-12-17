import { describe, expect, it } from 'vitest';
import {
  buildStoredConsent,
  classifyDecision,
  evaluateConsent,
  formatCookieDuration,
  parseStoredConsent,
  serializeStoredConsent,
  type TConsentConfig,
} from './cookie-consent';

const ID = '7d1f0a52-55a4-4c7e-9a43-7b0c4b8f1e21';
const NOW = Date.UTC(2027, 0, 10);

const config = (versions: Record<string, number> = { analytics: 1 }): TConsentConfig => ({
  revisionId: 'rev',
  revisionNumber: 3,
  publishedAt: '2027-01-01T00:00:00Z',
  categories: [
    { key: 'necessary', label: 'N', description: '', required: true, version: 1, definitions: [] },
    ...Object.entries(versions).map(([key, version]) => ({
      key,
      label: key,
      description: '',
      required: false,
      version,
      definitions: [],
    })),
  ],
});

describe('evaluateConsent', () => {
  it('fails closed without configuration and asks nothing', () => {
    expect(evaluateConsent(null, null, NOW)).toEqual({
      grants: { necessary: true },
      needsDecision: false,
      hasOptional: false,
    });
  });

  it('needs no banner when only necessary technologies are used', () => {
    const state = evaluateConsent(config({}), null, NOW);
    expect(state.needsDecision).toBe(false);
    expect(state.hasOptional).toBe(false);
  });

  it('asks a new visitor and grants nothing meanwhile', () => {
    const state = evaluateConsent(config(), null, NOW);
    expect(state).toEqual({
      grants: { necessary: true, analytics: false },
      needsDecision: true,
      hasOptional: true,
    });
  });

  it('honours a current grant and a refusal', () => {
    const cfg = config({ analytics: 1, marketing: 1 });
    const stored = buildStoredConsent(cfg, { analytics: true }, ID, NOW);
    expect(evaluateConsent(cfg, stored, NOW)).toEqual({
      grants: { necessary: true, analytics: true, marketing: false },
      needsDecision: false,
      hasOptional: true,
    });
  });

  it('drops a grant after a material change of that category and asks again', () => {
    const stored = buildStoredConsent(config({ analytics: 1 }), { analytics: true }, ID, NOW);
    const state = evaluateConsent(config({ analytics: 2 }), stored, NOW);
    expect(state.grants.analytics).toBe(false);
    expect(state.needsDecision).toBe(true);
  });

  it('never turns a refusal into a grant, whatever the version', () => {
    const stored = buildStoredConsent(config({ analytics: 1 }), { analytics: false }, ID, NOW);
    const state = evaluateConsent(config({ analytics: 5 }), stored, NOW);
    expect(state.grants.analytics).toBe(false);
    expect(state.needsDecision).toBe(false);
  });

  it('asks about a newly added purpose without touching earlier choices', () => {
    const stored = buildStoredConsent(config({ analytics: 1 }), { analytics: true }, ID, NOW);
    const state = evaluateConsent(config({ analytics: 1, marketing: 1 }), stored, NOW);
    expect(state.grants).toEqual({ necessary: true, analytics: true, marketing: false });
    expect(state.needsDecision).toBe(true);
  });

  it('treats an expired decision as no decision', () => {
    const stored = buildStoredConsent(config(), { analytics: true }, ID, NOW - 400 * 86_400_000);
    const state = evaluateConsent(config(), stored, NOW);
    expect(state.grants.analytics).toBe(false);
    expect(state.needsDecision).toBe(true);
  });
});

describe('parseStoredConsent', () => {
  it('round-trips a stored decision', () => {
    const stored = buildStoredConsent(config(), { analytics: true }, ID, NOW, true);
    expect(parseStoredConsent(serializeStoredConsent(stored))).toEqual(stored);
  });

  it.each([
    ['empty', ''],
    ['not json', '{oops'],
    ['wrong format', JSON.stringify({ v: 2 })],
    ['bad id', JSON.stringify({ v: 1, id: 'x', rev: 1, at: 1, exp: 2, c: {} })],
    [
      'necessary listed',
      JSON.stringify({ v: 1, id: ID, rev: 1, at: 1, exp: 2, c: { necessary: [0, 1] } }),
    ],
    [
      'bad choice',
      JSON.stringify({ v: 1, id: ID, rev: 1, at: 1, exp: 2, c: { analytics: [2, 1] } }),
    ],
    ['expiry before decision', JSON.stringify({ v: 1, id: ID, rev: 1, at: 5, exp: 2, c: {} })],
  ])('rejects %s', (_label, raw) => {
    expect(parseStoredConsent(raw)).toBeNull();
  });
});

describe('classifyDecision', () => {
  const cfg = config({ analytics: 1, marketing: 1 });
  it('names the four decisions', () => {
    expect(classifyDecision(cfg, { analytics: true, marketing: true }, null)).toBe('ACCEPT_ALL');
    expect(classifyDecision(cfg, {}, null)).toBe('NECESSARY_ONLY');
    expect(classifyDecision(cfg, { analytics: true }, null)).toBe('CUSTOM');
    const before = buildStoredConsent(cfg, { analytics: true }, ID, NOW);
    expect(classifyDecision(cfg, {}, before)).toBe('WITHDRAW');
  });
});

describe('formatCookieDuration', () => {
  it('uses Serbian plural forms', () => {
    expect(formatCookieDuration('SESSION', null)).toBe('Do zatvaranja pregledača');
    expect(formatCookieDuration('MONTHS', 1)).toBe('1 mesec');
    expect(formatCookieDuration('MONTHS', 13)).toBe('13 meseci');
    expect(formatCookieDuration('DAYS', 22)).toBe('22 dana');
    expect(formatCookieDuration('YEARS', 2)).toBe('2 godine');
  });
});
