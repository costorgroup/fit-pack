import { describe, expect, it, vi } from 'vitest';
import { ExpoPushSender } from './expo-push.sender.js';

const message = (to: string) => ({
  to,
  title: 'Dostava je na putu',
  body: 'Stiže',
  data: { href: '/deliveries' },
});
const reply = (body: unknown, status = 200) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('ExpoPushSender', () => {
  it('sends one request with the access token and maps tickets in order', async () => {
    const fetch = reply({
      data: [
        { status: 'ok', id: 'ticket-1' },
        { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
        { status: 'error', message: 'Too many', details: { error: 'MessageRateExceeded' } },
      ],
    });
    const sender = new ExpoPushSender('secret-access-token-123456', fetch);
    const results = await sender.send([message('A'), message('B'), message('C')]);
    expect(results).toEqual([
      { ok: true, ticket: 'ticket-1' },
      { ok: false, error: 'DeviceNotRegistered', deviceGone: true },
      { ok: false, error: 'MessageRateExceeded', deviceGone: false },
    ]);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://exp.host/--/api/v2/push/send');
    expect(init.headers.authorization).toBe('Bearer secret-access-token-123456');
    const sent = JSON.parse(init.body as string);
    expect(sent[0]).toMatchObject({
      to: 'A',
      title: 'Dostava je na putu',
      data: { href: '/deliveries' },
    });
  });

  it('throws on HTTP errors and malformed replies so the batch is retried', async () => {
    await expect(new ExpoPushSender(null, reply({}, 503)).send([message('A')])).rejects.toThrow(
      '503',
    );
    await expect(
      new ExpoPushSender(null, reply({ data: [] })).send([message('A')]),
    ).rejects.toThrow();
    const noToken = reply({ data: [{ status: 'ok', id: 't' }] });
    await new ExpoPushSender(null, noToken).send([message('A')]);
    expect(noToken.mock.calls[0]![1].headers.authorization).toBeUndefined();
  });

  it('refuses more than 100 messages per request', async () => {
    const many = Array.from({ length: 101 }, (_, i) => message(String(i)));
    await expect(new ExpoPushSender(null, reply({ data: [] })).send(many)).rejects.toThrow('100');
  });
});
