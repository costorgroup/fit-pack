# ADR 032 — Support inbox: podrska@ e-mail and app messages, answered from the admin

- Status: Accepted (phase 2 of the e-mail plan, after ADR 031)
- Date: 2026-12-01
- Changed by: ADR 034 (the support address is `contact@fitpack.rs`)

## Context

The owners want their own place for support conversations inside the application, without
paying for a help-desk product or per-user mailboxes. Three things must reach the same place:

- e-mail to `podrska@fitpack.rs`;
- replies to our e-mails (their Reply-To is `podrska@`, ADR 031);
- messages customers write in the app.

Incoming mail is received by Cloudflare Email Routing, which is free. Answers go out through the
same SMTP provider as the rest of our mail (Amazon SES).

## Decision

### Data (migration `20261214090000_support_inbox`)

- **`SupportThread`:**
  - number S-1001…, shown in admin and subjects;
  - channel `EMAIL` or `APP`;
  - status: `OPEN`, `WAITING_CUSTOMER` or `RESOLVED`;
  - subject, contact e-mail and name, and the linked customer (matched by e-mail; never a
    household member's placeholder address);
  - assignee, last message, and an "unanswered" flag.
- **`SupportMessage`:**
  - kind `INBOUND`, `OUTBOUND` or `NOTE`, and the author;
  - the new text (quotes removed) and the full text;
  - attachment names: files are not stored, staff ask again if needed;
  - the RFC 5322 `Message-ID` (unique: dedupe and threading).
- **E-mail outbox:** gains `fromAddress` and `headers`, so support answers go out from the
  support address with threading headers.
- **Permission `support.inbox`:** Super administrator, Menadžer operacija and Podrška. The
  migration grants it in production; the development seed keeps the mapping in step.

### Incoming e-mail

- **Worker:** `infra/cloudflare/email-worker`, a Cloudflare Email Worker using `postal-mime`.
  - It turns each message into text (HTML converted), lists attachments by name, and marks
    automatic mail (RFC 3834 `Auto-Submitted`, `Precedence`, X-Autoreply).
  - It POSTs JSON to `POST /v1/inbound/email`.
  - If the API refuses or is unreachable, it forwards the message to `BACKUP_TO`. Without a
    backup it fails, so the sender's server retries.
- **Signature:** HMAC-SHA256 over `"<timestamp>.<raw body>"` with `INBOUND_EMAIL_SECRET`,
  checked against the exact bytes. The request must be fresh (±5 minutes). The route does not
  exist (404) until the secret is set.
- **Threading:** a message joins a thread when it answers one of our messages
  (`In-Reply-To` / `References`), or its subject carries `[#S-n]`. Either applies only for the
  same sender or the same customer, so a forwarded or forged reference starts a new thread
  instead of entering someone else's.
- **Ignored:** mail from our own addresses and automatic replies, so there are no loops. The
  same `Message-ID` is stored once (Worker retries).
- **Quotes removed:** quoted earlier messages are stripped (`calc/email-text.ts`: English and
  Serbian reply headers, `>` quotes, signatures). The full text stays one click away.

### Admin › Podrška (`/support`, `/support/[id]`)

- **List:**
  - filters: active (open or waiting), open, waiting for the customer, resolved, all; mine or
    unassigned; search by subject, e-mail or S-number;
  - unanswered threads first, marked with a dot.
- **Thread:**
  - timeline of customer messages, answers and yellow internal notes;
  - assignment to staff with `support.inbox`; "Označi kao rešeno" or "Ponovo otvori";
  - the customer card with contact and the last five orders.
- **Answer** (`POST …/reply`):
  - it is stored and e-mailed from `SUPPORT_EMAIL_FROM` with subject
    `Re: <subject> [#S-n]`, our `Message-ID`, `In-Reply-To` (the last customer message) and
    `References`;
  - a known customer also gets it in the app, as a push "Odgovor podrške";
  - the thread becomes "waiting for the customer", is assigned to the answerer if nobody had
    it, and the answer is audited.
- **Internal note** (`…/notes`): never leaves the admin.

### Customer app (web `/support`, phone `support`)

- **Conversations:** the customer's own threads, marked "Novi odgovor" when ours is the latest.
- **New message:** web uses a dialog; the phone a card.
- **A thread:** shows the conversation (never internal notes) and a reply box. A reply reopens
  the thread.
- **Entry points:** the phone reaches it from Profil → Privatnost i podrška → Podrška, and from a
  "support reply" notification.

## Consequences

- **Cost:** support needs no extra paid service. Incoming mail is free on Cloudflare, and
  answers cost the same as other SES mail.
- **Attachments:** files are not kept. They are named in the thread, and staff ask for them
  again if needed. Storing them needs object storage, which is not yet configured.
- **Not tried for real yet:** real incoming mail needs the owners' Cloudflare setup
  (`docs/ops-runbooks/email-setup.md` step 4b). The Worker was run against a real MIME message
  with stubs, and its signature matches the API's, including non-ASCII text.
- Tests:
  - unit: quote stripping, subject reference, reply subject; the support e-mail template;
  - integration (`support.int.test.ts`):
    - signature, freshness and missing signature;
    - e-mail → thread linked to the customer, duplicate stored once;
    - answer e-mailed with threading headers from the support address;
    - the reply continues the thread with the quote removed;
    - an internal note is hidden from the customer;
    - a forged reference starts a new thread; auto-replies are ignored;
    - app messages reopen a resolved thread;
    - permissions and another customer's access;
  - e2e (`support.spec.ts`): customer writes, support notes and answers, customer sees the
    answer and not the note.
