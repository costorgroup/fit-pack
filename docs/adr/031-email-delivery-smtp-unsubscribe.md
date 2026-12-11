# ADR 031 — Real e-mail delivery over SMTP, reply address and one-click unsubscribe

- Status: Accepted (phase 1 of the e-mail plan; phase 2 is incoming mail → admin › Podrška)
- Date: 2026-12-01
- Changes: ADR 004 (development-only e-mail adapter)
- Changed by: ADR 034 (Resend instead of Amazon SES; `noreply@` sender)

## Context

The app could only "send" into the development mailbox, which was a launch blocker. The owners
asked for:

- the cheapest setup that does not land in spam;
- the possibility of their own inbox in the app later.

The chosen setup is:

- Cloudflare: DNS, plus Email Routing for incoming mail (free);
- Amazon SES for sending, about 0.10 $ per 1,000 messages;
- the support inbox built into the admin.

Gmail and Yahoo require SPF, DKIM and DMARC, and a one-click unsubscribe for non-transactional
mail.

## Decision

- **`EMAIL_PROVIDER=smtp`** (`SmtpEmailSender`, nodemailer):
  - any SMTP provider works by host and credentials alone: Amazon SES, and also Resend, Brevo or
    Postmark;
  - STARTTLS on 587, or TLS on 465, with pooled connections;
  - bodies are cleared from the outbox after sending, because links hold secrets.

  `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD` are required with it. Production still refuses
  `development`.

- **`EMAIL_REPLY_TO`** (e.g. `podrska@fitpack.rs`) is set on every message. The sender stays
  `no-reply@`, and customer replies reach a person.
- **One-click unsubscribe** (RFC 8058):
  - the dispatcher adds `List-Unsubscribe` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`
    to optional notifications only:
    - `meal_choice_reminder` → `cutoffReminders`;
    - `delivery_failed` and `delivery_on_the_way` → `deliveryUpdates`;
    - `renewal_reminder` → `renewalReminders`;
  - orders, payments and sign-in never carry them;
  - the link holds a stateless token `<user>.<kind>.<HMAC>`, keyed from the refresh secret.
- **Unsubscribe routes:**
  - `POST /v1/email/unsubscribe?token=…` (public, rate-limited, audited as `privacy.preferences`)
    switches that one kind off. This is what Gmail calls.
  - `GET` never unsubscribes, because link scanners follow links. It redirects to the app's
    `/unsubscribe` page, which shows what will stop and has an "Odjavi me" button.
  - `GET /v1/email/unsubscribe/info` gives that page its label.
- **Operator guide:** `docs/ops-runbooks/email-setup.md` covers:
  - Cloudflare DNS;
  - the SES domain identity with Easy DKIM and the custom MAIL FROM `bounce.fitpack.rs`;
  - the sandbox exit text;
  - the full record table, with one combined SPF and DMARC starting at `p=none`;
  - Email Routing for owners, staff and `podrska@`;
  - Gmail "Send mail as" through SES;
  - the server variables and checks: mail-tester, Gmail "Show original", Postmaster Tools.

## Consequences

- Real delivery needs only the operator's AWS and Cloudflare steps and five environment
  variables.
- **Bounces and complaints:** the SES account-level suppression list handles them. Feeding SES
  bounce and complaint events back into the app (to mark an address invalid) is a later
  improvement.
- **Staging:** keep the development adapter there, so a private test server never mails real
  customers.
- **Not verified against SES yet:** that needs the owners' AWS account. The adapter is
  provider-agnostic SMTP, and the headers and routes are covered by tests.
- Tests:
  - unit: token round-trip and tampering; headers only on optional templates;
  - integration: GET redirects without unsubscribing; one-click POST switches only that kind
    off; a tampered link is refused.
- **Phase 2:**
  - `podrska@` → Cloudflare Email Worker → signed API route → admin › Podrška, with replies sent
    through the same SMTP;
  - the customer "Podrška" page on web and mobile.
