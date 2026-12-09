import type { IPushSender, TPushMessage, TPushResult } from './push-sender.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

type TExpoTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message?: string; details?: { error?: string } };

/**
 * Expo push service (https://docs.expo.dev/push-notifications/sending-notifications/).
 * Sends up to 100 messages per request. A transport or HTTP error throws, so the dispatcher
 * retries the whole batch; a per-message error is returned as that message's result.
 * Not exercised against Expo from this environment (ADR 021): verify on staging first.
 */
export class ExpoPushSender implements IPushSender {
  readonly name = 'expo';

  constructor(
    private readonly accessToken: string | null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async send(messages: TPushMessage[]): Promise<TPushResult[]> {
    if (messages.length === 0) return [];
    if (messages.length > 100) throw new Error('Expo accepts at most 100 messages per request.');
    const response = await this.fetchImpl(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'accept-encoding': 'gzip, deflate',
        'content-type': 'application/json',
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
      },
      body: JSON.stringify(
        messages.map((m) => ({
          to: m.to,
          title: m.title,
          body: m.body,
          data: m.data ?? {},
          sound: 'default',
          priority: 'high',
          channelId: 'default',
        })),
      ),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Expo push HTTP ${response.status}`);
    const json = (await response.json()) as {
      data?: TExpoTicket[];
      errors?: { message: string }[];
    };
    if (!Array.isArray(json.data) || json.data.length !== messages.length) {
      throw new Error(json.errors?.[0]?.message ?? 'Unexpected Expo push response.');
    }
    return json.data.map((t) =>
      t.status === 'ok'
        ? { ok: true as const, ticket: t.id }
        : {
            ok: false as const,
            error: (t.details?.error ?? t.message ?? 'Expo push error').slice(0, 500),
            deviceGone: t.details?.error === 'DeviceNotRegistered',
          },
    );
  }
}
