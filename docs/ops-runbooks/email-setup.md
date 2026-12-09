# E-mail for fitpack.rs: sending without spam, forwarding, sending as @fitpack.rs

Setup for ADR 031:

- **Amazon SES** sends the app's e-mails (and the owners' replies) over SMTP.
- **Cloudflare** holds the DNS and forwards incoming mail.

Expected cost: 0–3 € a month (SES ≈ 0.10 $ per 1,000 messages; Cloudflare is free).

Do the steps in order. DNS records change within minutes on Cloudflare; SES checks them by
itself.

## 1. Cloudflare: DNS for fitpack.rs

1. Create a free Cloudflare account → **Add a site** → `fitpack.rs` → Free plan.
2. Cloudflare copies the existing records. Check that the website's records are there.
3. At the `.rs` registrar, replace the nameservers with the two Cloudflare shows
   (e.g. `xxx.ns.cloudflare.com`). Wait until Cloudflare says the site is **Active**.

## 2. Amazon SES (region Europe, Frankfurt `eu-central-1`)

1. Create an AWS account, switch the region to **Europe (Frankfurt)** and open **Amazon SES**.
2. **Identities → Create identity → Domain → `fitpack.rs`**:
   - Easy DKIM, RSA 2048-bit;
   - **Use a custom MAIL FROM domain**: `bounce.fitpack.rs`, behaviour on MX failure "Use default
     MAIL FROM".

   SES then lists the records for step 3.

3. **Account dashboard → Request production access**. The form is in English. Text that matches
   how the app sends:

   > Transactional e-mail for our meal subscription service in Serbia (fitpack.rs): account
   > verification, password reset, order and payment confirmations, delivery updates and plan
   > renewal reminders. Recipients are our own customers who registered and verified their
   > address. Optional notifications can be switched off in the app and carry a one-click
   > List-Unsubscribe header. Bounces and complaints are handled by the SES account-level
   > suppression list. Expected volume: under 50,000 messages per month.

   Approval usually takes a day or two. Until then SES sends only to verified addresses (enough
   for a first test).

4. **SMTP settings → Create SMTP credentials**. Note the user name and password, which are shown
   only once.
   - Create one set for the app, and one for each owner who will send from Gmail (step 5), so
     each can be revoked alone.
   - Host `email-smtp.eu-central-1.amazonaws.com`, port `587`.
5. **Configuration → Suppression list**: account level, bounces and complaints, on.

## 3. DNS records (Cloudflare → DNS → Records)

Every record is **DNS only**, the grey cloud: Cloudflare must not proxy mail records.

| Type  | Name                  | Content                                                            | Why                                                            |
| ----- | --------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------- |
| CNAME | `<token1>._domainkey` | `<token1>.dkim.amazonses.com`                                      | DKIM signature (3 records, tokens shown by SES in step 2.2)    |
| CNAME | `<token2>._domainkey` | `<token2>.dkim.amazonses.com`                                      | DKIM                                                           |
| CNAME | `<token3>._domainkey` | `<token3>.dkim.amazonses.com`                                      | DKIM                                                           |
| MX    | `bounce`              | `feedback-smtp.eu-central-1.amazonses.com` (priority 10)           | Bounces come back to SES under our domain                      |
| TXT   | `bounce`              | `v=spf1 include:amazonses.com ~all`                                | SPF for the MAIL FROM domain (aligns with `fitpack.rs`)        |
| TXT   | `@` (fitpack.rs)      | `v=spf1 include:_spf.mx.cloudflare.net include:amazonses.com ~all` | The **only** SPF record of the root domain: forwarding and SES |
| TXT   | `_dmarc`              | `v=DMARC1; p=none; rua=mailto:dmarc@fitpack.rs`                    | Start with reports only                                        |

Cloudflare Email Routing (step 4) adds its own MX records. If it adds a second SPF record on the
root, merge the two into the single line above.

After 2–4 weeks of clean DMARC reports, change `_dmarc` to
`v=DMARC1; p=quarantine; rua=mailto:dmarc@fitpack.rs`.

## 4. Incoming mail: Cloudflare Email Routing (free)

1. Cloudflare → **Email → Email Routing → Enable**, and accept the MX and SPF records it adds.
2. **Destination addresses**: add each owner's personal Gmail and confirm the e-mail
   Cloudflare sends there.
3. **Routing rules**, as custom addresses:

   | Address                | Goes to                                                             |
   | ---------------------- | ------------------------------------------------------------------- |
   | `filip@fitpack.rs`     | Filip's Gmail                                                       |
   | `<partner>@fitpack.rs` | the other owner's Gmail                                             |
   | `info@fitpack.rs`      | one or both owners                                                  |
   | `podrska@fitpack.rs`   | the Worker → admin › Podrška (step 4b); until then an owner's Gmail |
   | `dmarc@fitpack.rs`     | an owner's Gmail (weekly DMARC reports)                             |

   Staff (cooks, drivers):
   - `ime.prezime@fitpack.rs` forwarded to their own e-mail is free;
   - when someone leaves, delete the rule. Their admin login then can no longer be recovered
     through that address.

## 4b. `podrska@` into admin › Podrška (ADR 032)

1. Deploy the Worker in `infra/cloudflare/email-worker` (its README: `npm install`,
   `wrangler login`, `wrangler secret put INBOUND_EMAIL_SECRET`, set `API_URL` and `BACKUP_TO`,
   `wrangler deploy`).
2. Set the same `INBOUND_EMAIL_SECRET` on the API server, and restart the API.
3. Change the routing rule for `podrska@fitpack.rs` to **Send to a Worker → `fitpack-email`**.
4. Test it. Write to `podrska@` from your Gmail; the message appears in admin › Podrška.
   Answer it there: the reply comes from `podrska@fitpack.rs`, and answering that reply
   continues the same thread.

If the API is down, the Worker forwards the message to `BACKUP_TO`, so nothing is lost.

## 5. Owners send as `@fitpack.rs` from Gmail (free)

1. Gmail → Settings → **Accounts and Import → Send mail as → Add another email address**.
2. Enter the name and `filip@fitpack.rs`, and untick "Treat as an alias" only if you want
   replies to stay separate.
3. SMTP server `email-smtp.eu-central-1.amazonaws.com`, port `587`, TLS, with that owner's SES
   SMTP credentials (step 2.4).
4. Gmail sends a confirmation code to `filip@fitpack.rs`. Cloudflare forwards it back to the
   same Gmail; enter it.
5. In "When replying to a message", choose "Reply from the same address the message was sent
   to".

## 6. The app (server environment)

```dotenv
EMAIL_PROVIDER=smtp
EMAIL_FROM="FitPack <no-reply@fitpack.rs>"
EMAIL_REPLY_TO=podrska@fitpack.rs
SMTP_HOST=email-smtp.eu-central-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=<the app's SES SMTP user>
SMTP_PASSWORD=<the app's SES SMTP password>
API_PUBLIC_URL=https://api.fitpack.rs      # one-click unsubscribe links point here
WEB_APP_PUBLIC_URL=https://app.fitpack.rs  # unsubscribe confirmation page
```

- **Staging:** keep `EMAIL_PROVIDER=development` on the private staging server, so no customer
  can receive e-mail from it. For a one-off check there, use the SES sandbox and send only to
  verified addresses.
- **Sent e-mails:** each optional e-mail (meal-choice reminder, delivery updates, renewal
  reminder) carries `List-Unsubscribe` and `List-Unsubscribe-Post` headers. Gmail and Yahoo
  show them as an "Unsubscribe" button. Order, payment and sign-in e-mails never carry them.

## 7. Check before launch

1. Send any e-mail from the app, e.g. "Zaboravljena lozinka", to the address
   [mail-tester.com](https://www.mail-tester.com) shows. Fix everything below 10/10.
2. In Gmail open the message → **Show original**: SPF, DKIM and DMARC must say **PASS**.
3. Add `fitpack.rs` to [Google Postmaster Tools](https://postmaster.google.com) with the TXT
   record it asks for, and watch the spam rate. Keep it under 0.1 %.
4. In the first weeks, send only to real customers who signed up. Never import old or bought
   lists.
