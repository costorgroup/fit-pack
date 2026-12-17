import { createHmac, timingSafeEqual } from 'node:crypto';

/** "Nisam bio ja" links stay valid for a week (ADR 033). */
export const NOT_ME_VALID_SECONDS = 7 * 24 * 3600;

const sign = (secret: string, payload: string) =>
  createHmac('sha256', `${secret}:not-me`).update(payload).digest('base64url').slice(0, 32);

/** Stateless token for the sign-in a person did not make: `<user>.<session>.<expiry>.<sig>`. */
export const notMeToken = (secret: string, userId: string, sessionId: string, now = Date.now()) => {
  const exp = Math.floor(now / 1000) + NOT_ME_VALID_SECONDS;
  const payload = `${userId}.${sessionId}.${exp}`;
  return `${payload}.${sign(secret, payload)}`;
};

export const readNotMeToken = (secret: string, token: string, now = Date.now()) => {
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [userId, sessionId, exp, signature] = parts as [string, string, string, string];
  const uuid = /^[0-9a-f-]{36}$/;
  if (!uuid.test(userId) || !uuid.test(sessionId) || !/^\d+$/.test(exp)) return null;
  if (Number(exp) * 1000 < now) return null;
  const expected = Buffer.from(sign(secret, `${userId}.${sessionId}.${exp}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { userId, sessionId };
};
