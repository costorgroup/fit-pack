import { randomUUID } from 'node:crypto';
import {
  type IPaymentProvider,
  type TPaymentSession,
  type TPaymentSessionInput,
  type TProviderEvent,
  type TRefundInput,
  WebhookVerificationError,
} from './payment-provider.js';
import { SIGNATURE_HEADER, signPayload, verifySignature } from './signature.js';

/**
 * DEVELOPMENT payment adapter — moves no money. The "hosted page" is the customer app's
 * /checkout/dev-pay screen; it asks the API's development endpoint to emit a signed webhook,
 * exactly like a real provider would. Disabled in production by configuration.
 */
export class DevelopmentPaymentProvider implements IPaymentProvider {
  readonly name = 'development';
  readonly label = 'Razvojno plaćanje (bez novca)';

  constructor(
    private readonly secret: string,
    private readonly webAppUrl: string,
  ) {}

  async createSession(input: TPaymentSessionInput): Promise<TPaymentSession> {
    return {
      providerReference: `dev_${randomUUID()}`,
      redirectUrl: `${this.webAppUrl}/checkout/dev-pay?${input.group ? 'group' : 'intent'}=${encodeURIComponent(input.intentId)}`,
    };
  }

  /** DEVELOPMENT: no money moves; the refund "succeeds" at once with a dev reference. */
  async refund(input: TRefundInput): Promise<{ providerReference: string }> {
    return { providerReference: `dev_refund_${input.refundId.slice(0, 8)}` };
  }

  /** What the "provider" sends: a signed JSON body. */
  buildWebhook(event: TProviderEvent, now = new Date()) {
    const body = Buffer.from(JSON.stringify(event));
    return { body, headers: { [SIGNATURE_HEADER]: signPayload(this.secret, body, now) } };
  }

  parseWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer,
  ): TProviderEvent {
    const header = headers[SIGNATURE_HEADER];
    const check = verifySignature(this.secret, Array.isArray(header) ? header[0] : header, rawBody);
    if (check !== 'ok') throw new WebhookVerificationError(`signature ${check}`);
    const parsed = JSON.parse(rawBody.toString('utf8')) as Partial<TProviderEvent>;
    if (
      typeof parsed.eventId !== 'string' ||
      (parsed.type !== 'payment.succeeded' && parsed.type !== 'payment.failed') ||
      typeof parsed.providerReference !== 'string' ||
      typeof parsed.amount !== 'string' ||
      typeof parsed.currency !== 'string' ||
      typeof parsed.orderNumber !== 'string'
    ) {
      throw new WebhookVerificationError('malformed event');
    }
    return parsed as TProviderEvent;
  }
}
