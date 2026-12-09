import { createHmac, timingSafeEqual } from 'node:crypto';

/** Optional notifications and the preference that switches them off (ADR 013/030/031). */
export const UNSUBSCRIBE_BY_TEMPLATE = {
  meal_choice_reminder: 'cutoffReminders',
  delivery_failed: 'deliveryUpdates',
  delivery_on_the_way: 'deliveryUpdates',
  renewal_reminder: 'renewalReminders',
} as const satisfies Record<string, TUnsubscribeKey>;

export type TUnsubscribeKey = 'cutoffReminders' | 'deliveryUpdates' | 'renewalReminders';

export const UNSUBSCRIBE_LABELS: Record<TUnsubscribeKey, string> = {
  cutoffReminders: 'Podsetnik pre roka za izbor obroka',
  deliveryUpdates: 'Obaveštenja o dostavi',
  renewalReminders: 'Podsetnik za obnovu paketa',
};

const KEYS = new Set<string>(Object.keys(UNSUBSCRIBE_LABELS));

const sign = (secret: string, userId: string, key: string) =>
  createHmac('sha256', `${secret}:email-unsubscribe`)
    .update(`${userId}:${key}`)
    .digest('base64url')
    .slice(0, 32);

/** Stateless token for one user and one kind of notification: `<user>.<key>.<signature>`. */
export const unsubscribeToken = (secret: string, userId: string, key: TUnsubscribeKey) =>
  `${userId}.${key}.${sign(secret, userId, key)}`;

export const readUnsubscribeToken = (
  secret: string,
  token: string,
): { userId: string; key: TUnsubscribeKey } | null => {
  const [userId, key, signature] = token.split('.');
  if (!userId || !key || !signature || !KEYS.has(key)) return null;
  if (!/^[0-9a-f-]{36}$/.test(userId)) return null;
  const expected = Buffer.from(sign(secret, userId, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { userId, key: key as TUnsubscribeKey };
};

/** Optional notifications carry a one-click unsubscribe (RFC 8058; required by Gmail/Yahoo). */
export const unsubscribeHeaders = (
  apiPublicUrl: string,
  secret: string,
  row: { template: string; userId: string | null },
): { headers?: Record<string, string> } => {
  const key = UNSUBSCRIBE_BY_TEMPLATE[row.template as keyof typeof UNSUBSCRIBE_BY_TEMPLATE];
  if (!key || !row.userId) return {};
  const token = unsubscribeToken(secret, row.userId, key);
  return {
    headers: {
      'List-Unsubscribe': `<${apiPublicUrl.replace(/\/+$/, '')}/v1/email/unsubscribe?token=${token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
};
