# ADR 034 — Resend for sending; noreply@ and contact@ addresses

- Status: Accepted (changes the provider in ADR 031 and the support address in ADR 032)
- Date: 2026-12-10

## Context

ADR 031 chose Amazon SES for sending, with Cloudflare Email Routing for receiving. SES needs an
AWS account and a "production access" request before it sends to anyone. The owners prefer a
provider they can set up in minutes, with a readable log of every message, and they want these
addresses:

- `noreply@` for the app's messages;
- `contact@` for customer support;
- `filip@` and `zoran@` forwarded to their personal Gmail, and usable as senders there.

## Decision

- **Sending: Resend** over SMTP (`smtp.resend.com`, user `resend`, an API key as the password),
  in the EU region (Ireland).
  - The app needs no code change: ADR 031's SMTP adapter is provider-neutral. Port 2587 works
    like 587 if a host blocks 587.
  - One API key per user (the app, each owner), each limited to sending for `fitpack.rs`.
  - Plans: Free (100 a day) while testing; Pro (about $20 a month, no daily limit) at the launch.
- **Receiving stays on Cloudflare Email Routing**, unchanged. Resend's receiving delivers mail as
  webhooks to a server: it is not a mailbox and does not forward.
  - Resend's records sit on `send.fitpack.rs` and `resend._domainkey`, so they never clash with
    the receiving records on the root.
- **Addresses:**
  - `EMAIL_FROM` defaults to `FitPack <noreply@fitpack.rs>` (was `no-reply@`).
  - `SUPPORT_EMAIL_FROM` defaults to `FitPack podrška <contact@fitpack.rs>` (was `podrska@`).
  - The Worker accepts any address routed to it, so `podrska@` can still be added as a second
    route into the same inbox.
- **Personal mailboxes** stay in Gmail. A mailbox inside the admin would need spam filtering,
  attachment storage and safe HTML display, which Gmail already provides. Customer conversations
  already live in admin › Podrška (ADR 032).

## Consequences

- `docs/ops-runbooks/email-setup.md` describes Resend and Cloudflare instead of SES.
- The cost is a flat plan instead of SES's per-message price: $0 while testing, about $20 a
  month from the launch.
- Gmail "Send mail as" from `filip@` and `zoran@` counts toward the Resend quota and appears in
  its logs.
- Switching back to SES (or to Brevo or Postmark) remains a change of four `SMTP_*` variables
  and DNS records.
