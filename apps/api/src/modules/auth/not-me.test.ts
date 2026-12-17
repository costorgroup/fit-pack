import { describe, expect, it } from 'vitest';
import { NOT_ME_VALID_SECONDS, notMeToken, readNotMeToken } from './not-me.js';

const user = '0b6c7c1e-3a1f-4f49-9d3e-2f5a8c7d9e10';
const session = '5d1f0c2a-7b3e-4a8f-9c6d-1e2f3a4b5c6d';

describe('"Nisam bio ja" token (ADR 033)', () => {
  it('round-trips within a week and expires after', () => {
    const now = Date.UTC(2026, 11, 16);
    const token = notMeToken('secret', user, session, now);
    expect(readNotMeToken('secret', token, now)).toEqual({ userId: user, sessionId: session });
    expect(readNotMeToken('secret', token, now + (NOT_ME_VALID_SECONDS + 1) * 1000)).toBeNull();
  });

  it('refuses another secret or a changed token', () => {
    const token = notMeToken('secret', user, session);
    expect(readNotMeToken('other', token)).toBeNull();
    expect(readNotMeToken('secret', token.replace(session, user))).toBeNull();
    expect(readNotMeToken('secret', 'x.y.z')).toBeNull();
  });
});
