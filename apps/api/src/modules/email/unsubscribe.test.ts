import { describe, expect, it } from 'vitest';
import { readUnsubscribeToken, unsubscribeHeaders, unsubscribeToken } from './unsubscribe.js';

const user = '0b6c7c1e-3a1f-4f49-9d3e-2f5a8c7d9e10';

describe('unsubscribe token (ADR 031)', () => {
  it('round-trips user and notification kind', () => {
    const token = unsubscribeToken('secret', user, 'renewalReminders');
    expect(readUnsubscribeToken('secret', token)).toEqual({
      userId: user,
      key: 'renewalReminders',
    });
  });

  it('refuses a token signed with another secret, for another kind or tampered', () => {
    const token = unsubscribeToken('secret', user, 'renewalReminders');
    expect(readUnsubscribeToken('other', token)).toBeNull();
    expect(
      readUnsubscribeToken('secret', token.replace('renewalReminders', 'deliveryUpdates')),
    ).toBeNull();
    expect(readUnsubscribeToken('secret', `${token}x`)).toBeNull();
    expect(readUnsubscribeToken('secret', 'garbage')).toBeNull();
  });

  it('adds one-click unsubscribe headers only to optional notifications', () => {
    const optional = unsubscribeHeaders('https://api.fitpack.rs/', 'secret', {
      template: 'renewal_reminder',
      userId: user,
    });
    expect(optional.headers?.['List-Unsubscribe']).toBe(
      `<https://api.fitpack.rs/v1/email/unsubscribe?token=${unsubscribeToken('secret', user, 'renewalReminders')}>`,
    );
    expect(optional.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
    // Orders, payments and sign-in are never "unsubscribable".
    expect(
      unsubscribeHeaders('https://x', 's', { template: 'order_confirmed', userId: user }),
    ).toEqual({});
    expect(
      unsubscribeHeaders('https://x', 's', { template: 'renewal_reminder', userId: null }),
    ).toEqual({});
  });
});
