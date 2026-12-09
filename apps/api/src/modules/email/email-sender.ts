export type TOutgoingEmail = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Replies go here (e.g. podrska@), the sender stays no-reply. */
  replyTo?: string;
  /** Extra headers, e.g. List-Unsubscribe for optional notifications (RFC 8058). */
  headers?: Record<string, string>;
};

/** Provider port. Real providers are added once a contract exists (ADR 004). */
export interface IEmailSender {
  readonly name: string;
  /** Clear stored bodies after sending (true for real providers: links contain secrets). */
  readonly redactAfterSend: boolean;
  send(email: TOutgoingEmail): Promise<void>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
