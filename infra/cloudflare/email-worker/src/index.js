import PostalMime from 'postal-mime';
import { hmacHex } from './sign.js';

/**
 * Cloudflare Email Worker for contact@fitpack.rs (ADR 032, address per ADR 034).
 *
 * Every e-mail routed to this Worker is parsed, reduced to plain text (attachments are listed by
 * name, files are not kept) and sent, signed, to the API's support inbox. If the API cannot be
 * reached, the message is forwarded to BACKUP_TO so nothing is lost; set ALWAYS_COPY=true to keep
 * a copy there for every message.
 */

const MAX_TEXT = 60_000;

/** Very small HTML → text for e-mails that have no text part. */
const htmlToText = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Out-of-office and other automatic mail (RFC 3834) must never get an answer. */
const isAutomatic = (headers) =>
  (headers.get('auto-submitted') ?? 'no').toLowerCase() !== 'no' ||
  /^(bulk|junk|list|auto_reply)$/i.test(headers.get('precedence') ?? '') ||
  headers.has('x-autoreply') ||
  headers.has('x-autorespond');

export default {
  async email(message, env) {
    const raw = await new Response(message.raw).arrayBuffer();
    const parsed = await PostalMime.parse(raw);
    const text = (parsed.text || htmlToText(parsed.html || '')).slice(0, MAX_TEXT);
    const body = JSON.stringify({
      from: parsed.from?.address || message.from,
      fromName: parsed.from?.name || undefined,
      to: message.to,
      subject: (parsed.subject || '').slice(0, 998),
      text: text || '(prazna poruka)',
      messageId: parsed.messageId || undefined,
      inReplyTo: parsed.inReplyTo || undefined,
      references: parsed.references
        ? String(parsed.references).split(/\s+/).filter(Boolean).slice(-50)
        : undefined,
      attachments: (parsed.attachments || [])
        .map((a) => String(a.filename || 'prilog').slice(0, 200))
        .slice(0, 50),
      automatic: isAutomatic(message.headers) || undefined,
    });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = await hmacHex(env.INBOUND_EMAIL_SECRET, `${timestamp}.${body}`);

    let delivered = false;
    try {
      const res = await fetch(`${env.API_URL.replace(/\/+$/, '')}/v1/inbound/email`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-fp-timestamp': timestamp,
          'x-fp-signature': signature,
        },
        body,
      });
      delivered = res.ok;
      if (!res.ok) console.error(`Inbox refused the e-mail: ${res.status} ${await res.text()}`);
    } catch (error) {
      console.error('Inbox unreachable', error);
    }

    if (env.BACKUP_TO && (!delivered || env.ALWAYS_COPY === 'true')) {
      await message.forward(env.BACKUP_TO);
    } else if (!delivered) {
      // No backup mailbox: a temporary failure makes the sender's server try again later.
      throw new Error('Support inbox unavailable');
    }
  },
};
