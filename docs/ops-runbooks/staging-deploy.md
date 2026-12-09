# Private staging server: FitPack online, behind a password

This guide puts the whole of FitPack on one rented server: API, database, Redis, website,
customer app, admin and HTTPS. The three websites open only with a user name and password, and
search engines never index them. Files: `infra/deploy/`.

What runs where:

| Address (default)          | What         | Protected by password                    |
| -------------------------- | ------------ | ---------------------------------------- |
| `staging.fitpack.rs`       | website      | yes                                      |
| `app.staging.fitpack.rs`   | customer app | yes                                      |
| `admin.staging.fitpack.rs` | admin        | yes                                      |
| `api.staging.fitpack.rs`   | API          | no (own sign-in; the phone app needs it) |

The server runs in `NODE_ENV=staging`:

- payments are simulated;
- e-mail goes to admin › Razvojno sanduče;
- push goes to the development inbox;
- the demo seed is allowed.

Nothing reaches real customers.

## 1. Server (once)

1. **Rent the server.** Take a Hetzner Cloud server: **CPX21** (3 vCPU, 4 GB, about 8–10 € a
   month), Ubuntu 24.04, location Nuremberg or Falkenstein.
   - Add your SSH key when creating it.
   - Building the three Next.js apps needs memory, so do not choose anything smaller.
     `setup-server.sh` adds 4 GB swap.
2. **Copy the setup script** from your computer:

   ```bash
   scp infra/deploy/setup-server.sh root@<server-ip>:/root/
   ```

3. **Run it** on the server:

   ```bash
   ssh root@<server-ip>
   bash /root/setup-server.sh
   ```

   It installs Docker and a firewall (only 22, 80 and 443 open), swap, automatic security
   updates and `/opt/fitpack`.

## 2. DNS (once)

Create four **A** records pointing to the server's IP:

- `staging`
- `app.staging`
- `admin.staging`
- `api.staging`

On Cloudflare, set them to **DNS only** (grey cloud). Caddy then gets the HTTPS certificates
itself.

Wait until `ping app.staging.fitpack.rs` shows the server's IP.

## 3. Settings on the server (once)

```bash
ssh root@<server-ip>
mkdir -p /opt/fitpack/infra/deploy
nano /opt/fitpack/infra/deploy/.env     # paste infra/deploy/.env.example and fill it in
```

- Generate every secret with `openssl rand -hex 32`. Each value must be different.
- **Password for the websites.** After the first code copy (step 4) you can hash it on the
  server:

  ```bash
  docker run --rm caddy:2-alpine caddy hash-password --plaintext 'your-password'
  ```

  Put the result in `BASIC_AUTH_HASH='…'`, inside **single** quotes.

- `SEED_DEV_PASSWORD` must be a new, long password. The one in the README is public.

## 4. Deploy (first time and every update)

From your computer, in the repository root:

```bash
infra/deploy/push.sh root@<server-ip>
```

This copies the code (never your local `.env`) and runs `deploy.sh` on the server:

1. it builds the images, which takes 10–15 minutes the first time and less later;
2. it starts the database and Redis;
3. it starts the API, which applies database migrations before it starts;
4. it starts the websites and Caddy.

The server's `.env` and data stay untouched.

If the code is on GitHub instead, the server can `git pull` and then run
`cd /opt/fitpack/infra/deploy && ./deploy.sh`.

## 5. Demo data (optional, once)

```bash
ssh root@<server-ip>
cd /opt/fitpack/infra/deploy
docker compose exec api pnpm exec tsx prisma/seed.ts
# Driver routes for vozac@fitpack.test today; only once customers have paid plans with
# locked days for today:
docker compose exec -e ADMIN_ORIGIN=https://admin.staging.fitpack.rs api pnpm demo:driver-routes
```

Demo accounts are `*@fitpack.test`, with the `SEED_DEV_PASSWORD` you chose.

## 6. Check

1. `https://api.staging.fitpack.rs/v1/health` shows `"status":"ok"`.
2. `https://app.staging.fitpack.rs` asks for the user name and password first, then shows the
   sign-in.
3. Sign in to the admin. Admin › Razvojno sanduče shows every e-mail the system "sent".

The website pages fill in from the API within 5 minutes of the first start. They are built
before the API runs.

## 7. Phone (Expo Go)

In your local `.env` set:

```
EXPO_PUBLIC_API_URL=https://api.staging.fitpack.rs/v1
```

Then start `pnpm --filter @fitpack/mobile start`. The phone works from anywhere; it no longer
needs to be on the same Wi-Fi network as your computer.

## 8. Backups

Add a daily database backup at 03:30 on the server (`crontab -e`):

```
30 3 * * * /opt/fitpack/infra/deploy/backup.sh >> /var/log/fitpack-backup.log 2>&1
```

- It keeps 14 days in `infra/deploy/backups`.
- Copy them off the server as well, e.g. a Hetzner Storage Box with `rsync`. A backup on the same
  disk does not survive a lost server.
- To restore, see `backup-restore.md`.

## Everyday commands (on the server, in `/opt/fitpack/infra/deploy`)

| Task                | Command                                                |
| ------------------- | ------------------------------------------------------ |
| State of everything | `docker compose ps`                                    |
| API log             | `docker compose logs -f api`                           |
| Restart one part    | `docker compose restart admin`                         |
| Database shell      | `docker compose exec postgres psql -U fitpack fitpack` |
| Stop everything     | `docker compose down` (data stays in volumes)          |

## Going public later

1. Remove the `import protected` lines from `infra/deploy/Caddyfile`.
2. Point the real addresses at the server (`fitpack.rs`, `app.fitpack.rs` and so on) and change
   the `*_HOST` values.
3. Set `NODE_ENV=production`. The API then refuses development providers, so real e-mail
   (ADR 031), payments, fiscalization and push must be configured first. Also set
   `STAFF_MFA_REQUIRED=true` and `SITE_INDEXABLE=true`.
4. Go through `docs/launch-readiness.md`.
