/**
 * Payment provider port (spec §13, ADR 010). A real acquirer (card) or bank (IPS) adapter
 * implements this once a merchant contract and sandbox credentials exist. Card data never
 * reaches this system: providers host the payment page and call back with signed events.
 */
export type TPaymentSessionInput = {
  intentId: string;
  /** Set for a household group payment (`intentId` is then the group's id). */
  group?: boolean;
  orderNumber: string;
  amount: string;
  currency: 'RSD';
  method: 'CARD' | 'IPS';
};

export type TPaymentSession = { providerReference: string; redirectUrl: string };

export type TProviderEvent = {
  eventId: string;
  type: 'payment.succeeded' | 'payment.failed';
  providerReference: string;
  amount: string;
  currency: string;
  orderNumber: string;
  failureReason?: string;
};

export class WebhookVerificationError extends Error {}

export interface IPaymentProvider {
  readonly name: string;
  /** Human label; development adapters must say so. */
  readonly label: string;
  createSession(input: TPaymentSessionInput): Promise<TPaymentSession>;
  /** Verifies the signature over the raw body and parses the event, or throws. */
  parseWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer,
  ): TProviderEvent;
  /** Returns money to the original card/IPS payment; resolves with the provider's reference. */
  refund(input: TRefundInput): Promise<{ providerReference: string }>;
}

export type TRefundInput = {
  refundId: string;
  /** The captured payment's provider reference. */
  paymentReference: string;
  amount: string;
  currency: 'RSD';
};

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
