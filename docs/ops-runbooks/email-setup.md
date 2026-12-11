# E-mail for fitpack.rs: Resend for sending, Cloudflare for receiving

Setup for ADR 031, 032 and 034. Who does what:

| Address              | Sends (from)                                        | Receives (to)                                  |
| -------------------- | --------------------------------------------------- | ---------------------------------------------- |
| `noreply@fitpack.rs` | **Resend**: the app's codes, receipts and reminders | nobody (no route)                              |
| `contact@fitpack.rs` | **Resend**: answers from admin › Podrška            | **Cloudflare** → Worker → admin › Podrška      |
| `filip@fitpack.rs`   | **Resend**: Gmail "Send mail as"                    | **Cloudflare** → Filip's Gmail                 |
| `zoran@fitpack.rs`   | **Resend**: Gmail "Send mail as"                    | **Cloudflare** → Zoran's Gmail                 |
| `dmarc@fitpack.rs`   | —                                                   | **Cloudflare** → Filip's Gmail (DMARC reports) |

Cost:

- **Resend Free** ($0) while testing: 3,000 messages a month, at most **100 a day**.
- **Resend Pro** (about $20 a month, 50,000 messages, no daily limit) at the launch, because
  reminder days go over 100.
- Gmail "Send mail as" counts toward the same quota as the app.
- Cloudflare is free.

Do the steps in order. DNS records change within minutes on Cloudflare.

## 1. Cloudflare: DNS for fitpack.rs

The nameservers of `fitpack.rs` point to Cloudflare. Every mail record below is **DNS only**
(grey cloud): Cloudflare must not proxy mail records.

## 2. Resend: the domain (region EU)

1. Create an account at [resend.com](https://resend.com) → **Domains → Add Domain** →
   `fitpack.rs`, region **Ireland (`eu-west-1`)**.
2. Resend lists the DNS records. If it offers to configure Cloudflare automatically, accept.
   Otherwise add them in Cloudflare → **DNS → Records**, exactly as Resend shows them:

   | Type | Name                | Content                                      | Why                                 |
   | ---- | ------------------- | -------------------------------------------- | ----------------------------------- |
   | TXT  | `resend._domainkey` | `p=MIGf…` (the key Resend shows)             | DKIM signature for `fitpack.rs`     |
   | MX   | `send`              | `feedback-smtp.eu-west-1.amazonses.com` (10) | Bounces come back under our domain  |
   | TXT  | `send`              | `v=spf1 include:amazonses.com ~all`          | SPF for the bounce domain (aligned) |

   These records live on `send.fitpack.rs` and `resend._domainkey`, so they never clash with
   the receiving records on `fitpack.rs` itself (step 4).

3. Click **Verify**. The domain turns **Verified** within minutes.
4. **API Keys → Create API Key**, permission **Sending access**, domain `fitpack.rs`. Create one
   key for each user, so each can be revoked alone:
   - `fitpack-app`, for the API;
   - `filip-gmail`;
   - `zoran-gmail`.

   A key is shown only once: store it in your password manager.

Bounces and spam complaints are suppressed by Resend automatically (**Suppressions**).

## 3. DMARC

In Cloudflare → **DNS → Records**, add:

| Type | Name     | Content                                         |
| ---- | -------- | ----------------------------------------------- |
| TXT  | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@fitpack.rs` |

- Start with reports only (`p=none`).
- After 2–4 weeks of clean reports, change it to
  `v=DMARC1; p=quarantine; rua=mailto:dmarc@fitpack.rs`.

## 4. Receiving: Cloudflare Email Routing (free)

1. Cloudflare → **Email → Email Routing → Enable**, and accept the MX and SPF records it adds
   on `fitpack.rs`. That root SPF (`include:_spf.mx.cloudflare.net`) is the only SPF record of
   the root; Resend does not need one there.
2. **Destination addresses:** add Filip's and Zoran's personal Gmail, and confirm the e-mail
   Cloudflare sends to each.
3. **Routing rules → Create address:**

   | Address   | Action                                                                |
   | --------- | --------------------------------------------------------------------- |
   | `filip`   | Send to Filip's Gmail                                                 |
   | `zoran`   | Send to Zoran's Gmail                                                 |
   | `dmarc`   | Send to Filip's Gmail                                                 |
   | `contact` | Send to a Worker → `fitpack-email` (step 5); until then Filip's Gmail |

4. Leave **Catch-all** off. Mail to unknown addresses, including `noreply@`, is then refused.

Staff (cooks, drivers):

- `ime.prezime@fitpack.rs` forwarded to their own e-mail is free;
- when someone leaves, delete the rule. Their admin login can then no longer be recovered
  through that address.

## 5. contact@ into admin › Podrška (ADR 032)

1. Deploy the Worker in `infra/cloudflare/email-worker` (its README: `npm install`,
   `wrangler login`, `wrangler secret put INBOUND_EMAIL_SECRET`, `wrangler secret put BACKUP_TO`,
   `wrangler deploy`). `API_URL` is already `https://api.fitpack.rs`.
2. Set the same `INBOUND_EMAIL_SECRET` on the API (step 7).
3. Change the routing rule for `contact` to **Send to a Worker → `fitpack-email`**.
4. Test it. Write to `contact@` from your Gmail; the message appears in admin › Podrška.
   Answer it there: the reply comes from `contact@fitpack.rs`, and answering that reply
   continues the same thread.

If the API is down, the Worker forwards the message to `BACKUP_TO`, so nothing is lost.

## 6. Owners send as @fitpack.rs from Gmail

Each owner, with their own Resend key (step 2.4), in Gmail on a computer:

1. **Settings → See all settings → Accounts and Import → Send mail as → Add another email
   address**.
2. Name (e.g. `Filip Maksimović`) and `filip@fitpack.rs`; keep "Treat as an alias" ticked.
3. SMTP server:

   | Field    | Value                |
   | -------- | -------------------- |
   | Server   | `smtp.resend.com`    |
   | Port     | `587`, TLS           |
   | Username | `resend`             |
   | Password | that owner's API key |

4. Gmail sends a confirmation code to `filip@fitpack.rs`. Cloudflare forwards it back to the
   same Gmail; enter it.
5. In "When replying to a message", choose "Reply from the same address the message was sent
   to".

Messages sent this way pass through Resend and appear in its logs.

## 7. The app (App Platform → `api` → Environment Variables)

| Variable               | Value                                  | Encrypt |
| ---------------------- | -------------------------------------- | ------- |
| `EMAIL_PROVIDER`       | `smtp`                                 |         |
| `SMTP_HOST`            | `smtp.resend.com`                      |         |
| `SMTP_PORT`            | `587` (`2587` if sending times out)    |         |
| `SMTP_USER`            | `resend`                               |         |
| `SMTP_PASSWORD`        | the `fitpack-app` API key              | ✓       |
| `EMAIL_FROM`           | `FitPack <noreply@fitpack.rs>`         |         |
| `EMAIL_REPLY_TO`       | `contact@fitpack.rs`                   |         |
| `SUPPORT_EMAIL_FROM`   | `FitPack podrška <contact@fitpack.rs>` |         |
| `INBOUND_EMAIL_SECRET` | the Worker's secret (step 5)           | ✓       |

`API_PUBLIC_URL` and `WEB_APP_PUBLIC_URL` are already set; the one-click unsubscribe links use
them.

- **Port 2587:** some hosts block outgoing port 587. Resend also listens on 2587, and the app
  handles it like 587.
- **Demo accounts:** the seed's `*@fitpack.test` addresses cannot receive mail. With real
  e-mail on, avoid actions that mail them (e.g. "Zaboravljena lozinka" for a demo account):
  each one is a bounce against the domain's reputation.
- **Sent e-mails:** each optional e-mail (meal-choice reminder, delivery updates, renewal
  reminder) carries `List-Unsubscribe` and `List-Unsubscribe-Post` headers. Gmail and Yahoo
  show them as an "Unsubscribe" button. Order, payment and sign-in e-mails never carry them.

## 8. Check before launch

1. Send any e-mail from the app, e.g. "Zaboravljena lozinka" for your own account, to the
   address [mail-tester.com](https://www.mail-tester.com) shows. Fix everything below 10/10.
2. In Gmail open the message → **Show original**: SPF, DKIM and DMARC must say **PASS**.
3. Add `fitpack.rs` to [Google Postmaster Tools](https://postmaster.google.com) (a TXT record
   in Cloudflare). It shows the domain's reputation with Gmail once volume grows.
4. Before the launch, move Resend to **Pro**: the free plan stops at 100 messages a day.
5. Later, if you send newsletters or promotions, send them from a separate subdomain (e.g.
   `news.fitpack.rs`), so complaints about marketing never touch codes and receipts.
