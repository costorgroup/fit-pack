import { createTransport, type Transporter } from 'nodemailer';
import { type IEmailSender, type TOutgoingEmail } from './email-sender.js';

/**
 * Real delivery over SMTP (ADR 031, Resend per ADR 034): Resend, Amazon SES, Brevo or Postmark —
 * chosen by host and credentials only. STARTTLS on 587 or 2587 (or TLS on 465); the provider signs with DKIM for the
 * verified domain. Bodies are cleared from the outbox after sending (links hold secrets).
 */
export class SmtpEmailSender implements IEmailSender {
  readonly name = 'smtp';
  readonly redactAfterSend = true;
  private readonly transport: Transporter;

  constructor(config: { host: string; port: number; user: string; password: string }) {
    this.transport = createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      requireTLS: config.port !== 465,
      auth: { user: config.user, pass: config.password },
      pool: true,
      maxConnections: 3,
    });
  }

  async send(email: TOutgoingEmail): Promise<void> {
    await this.transport.sendMail({
      from: email.from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(email.replyTo ? { replyTo: email.replyTo } : {}),
      ...(email.headers ? { headers: email.headers } : {}),
    });
  }
}
