import { describe, expect, it } from 'vitest';
import { signPayload, verifySignature } from './signature.js';

const secret = 'test-secret-0123456789-0123456789-abc';
const body = Buffer.from('{"eventId":"e1"}');
const now = new Date('2026-11-25T12:00:00Z');

describe('webhook signatures', () => {
  it('accepts a fresh signature over the exact body', () => {
    expect(verifySignature(secret, signPayload(secret, body, now), body, now)).toBe('ok');
  });

  it('rejects tampering, wrong secrets, replays and garbage', () => {
    const header = signPayload(secret, body, now);
    expect(verifySignature(secret, header, Buffer.from('{"eventId":"e2"}'), now)).toBe('mismatch');
    expect(verifySignature('another-secret-0123456789-0123456789', header, body, now)).toBe(
      'mismatch',
    );
    expect(verifySignature(secret, header, body, new Date(now.getTime() + 301_000))).toBe('stale');
    expect(verifySignature(secret, undefined, body, now)).toBe('missing');
    expect(verifySignature(secret, 't=x,v1=zz', body, now)).toBe('malformed');
  });
});
