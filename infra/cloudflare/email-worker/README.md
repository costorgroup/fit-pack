# FitPack support e-mail Worker

Receives e-mail sent to `podrska@fitpack.rs` (Cloudflare Email Routing) and delivers it to
**admin › Podrška**, signed, as text. Attachments are listed by name only. If the API is down,
the message goes to `BACKUP_TO`. Background: ADR 032, `docs/ops-runbooks/email-setup.md`.

## Deploy (once, then after each change)

```bash
cd infra/cloudflare/email-worker
npm install
npx wrangler login                          # the Cloudflare account that has fitpack.rs
openssl rand -hex 32                        # → the shared secret
npx wrangler secret put INBOUND_EMAIL_SECRET   # paste the secret
# edit wrangler.toml: API_URL (and BACKUP_TO = an owner's Gmail verified in Email Routing)
npx wrangler deploy
```

On the API server set the same value: `INBOUND_EMAIL_SECRET=<secret>` and restart the API.

## Route the address

Cloudflare → **Email → Email Routing → Routing rules → Create address**:
`podrska` → action **Send to a Worker** → `fitpack-email`.

## Check

1. Send an e-mail to `podrska@fitpack.rs` from your own Gmail.
2. Admin › Podrška shows it within seconds, linked to the customer if the sender is one.
3. Answer it from the admin: the reply arrives from `podrska@fitpack.rs`; answering that reply
   continues the same thread.
4. `npx wrangler tail` shows errors live (e.g. a wrong secret: "Inbox refused … 401").
