# FitPack on DigitalOcean (App Platform + Managed PostgreSQL + Valkey droplet)

This guide runs FitPack on DigitalOcean. Every push to `master` builds and deploys it again.
The app spec is `.do/app.yaml`, and the images come from `infra/deploy/api.Dockerfile` and
`infra/deploy/next.Dockerfile`.

| Address            | Component  | Size (2026 prices)              |
| ------------------ | ---------- | ------------------------------- |
| `fitpack.rs`       | `web`      | `apps-s-1vcpu-0.5gb`, $5        |
| `app.fitpack.rs`   | `app`      | `apps-s-1vcpu-0.5gb`, $5        |
| `admin.fitpack.rs` | `admin`    | `apps-s-1vcpu-0.5gb`, $5        |
| `api.fitpack.rs`   | `api`      | `apps-s-1vcpu-1gb`, $12         |
| (private)          | PostgreSQL | Managed, 1 GB, 1 node, $15      |
| (private)          | Valkey     | Droplet, Premium Intel 1 GB, $8 |
|                    | **Total**  | **about $50 a month**           |

If a website restarts with "out of memory", move it to `apps-s-1vcpu-1gb-fixed` ($10).

The app runs in `NODE_ENV=staging`, like `staging-deploy.md`:

- payments are simulated;
- e-mail goes to admin › Razvojno sanduče;
- the demo seed is allowed.

`NODE_ENV=production` refuses to start until real payment, fiscalization and storage adapters
exist.

While FitPack is not public, the websites ask for a password (`SITE_BASIC_AUTH`, ADR 033), and
search engines do not index them (`SITE_INDEXABLE=false`). Account sign-up can be closed in
admin › Sistem › Funkcije (step 6).

Put everything in **Frankfurt (FRA1)** and in the same VPC.

## 1. GitHub access (once)

1. DigitalOcean → **Apps → Create App → GitHub**.
2. Install the DigitalOcean GitHub app on the **costorgroup** organization, with access to
   `fit-pack`. An organization owner may have to approve it.
3. Cancel the wizard. The app is created from the spec in step 4.

## 2. Database (once)

1. **Databases → Create → PostgreSQL 17**, Frankfurt, Basic 1 GB, one node. Name it
   **`fitpack-db`**, which the spec expects.
2. In the cluster's **Users & Databases** tab, add the user **`fitpack`** and the database
   **`fitpack`**.
3. **Backups:** daily backups are included, with a 7-day point-in-time restore.

The app spec attaches the cluster. That adds the app as a trusted source, and it fills in
`DATABASE_URL` and `DATABASE_CA_CERT`.

## 3. Valkey droplet (once)

1. **Droplets → Create**:
   - Frankfurt, Ubuntu 24.04, Premium Intel 1 vCPU / 1 GB ($8; Basic $4–6 where the account offers it);
   - in the **same VPC** as the database (the default VPC of FRA1);
   - with your SSH key;
   - no Droplet backups: Valkey keeps nothing that cannot be recreated.

   A droplet cannot join a VPC after it is created.

2. **Networking → Firewalls → Create**:
   - inbound SSH (22) only from your IP;
   - inbound TCP 6379 only from the VPC range (e.g. `10.114.0.0/20`, shown under
     **Networking → VPC**).

   Apply the firewall to the droplet.

3. On the droplet, install Docker (`curl -fsSL https://get.docker.com | sh`), then run:

   ```bash
   PRIVATE_IP=$(curl -s http://169.254.169.254/metadata/v1/interfaces/private/0/ipv4/address)
   PASSWORD=$(openssl rand -hex 24); echo "Valkey password: $PASSWORD"
   docker run -d --name valkey --restart unless-stopped \
     -p "$PRIVATE_IP:6379:6379" -v valkey-data:/data \
     valkey/valkey:8-alpine valkey-server --appendonly yes --requirepass "$PASSWORD"
   ```

   Port 6379 listens only on the private IP. Docker ignores `ufw`, so the private-IP binding
   and the cloud firewall are what keep it closed.

4. Your `REDIS_URL` is `redis://:<password>@<private IP>:6379`.

Today the API only checks Redis in `/v1/health`. If Valkey is down, the API keeps working
and reports `degraded`.

## 4. Create the app (once)

1. `.do/app.yaml` names the app `fitpack-app` and holds the ID of `default-fra1` (the UUID in the address bar of **Networking → VPC → default-fra1**). Change both if you set up a new account or app.
2. **Apps → Create App → "Import from App Spec"** and upload `.do/app.yaml`. You can also use
   `doctl apps create --spec .do/app.yaml`.
3. Before the first deploy finishes, open **Settings → api → Environment Variables**. Replace
   every `REPLACE_ME` and tick **Encrypt**.
   - Generate each secret with `openssl rand -hex 32`. Each value must be different.
   - `SEED_DEV_PASSWORD` must be a new, long password.

   The API refuses to start while a secret is too short, so a forgotten `REPLACE_ME` shows up
   in the deploy log.

   Also set the app-level **`SITE_BASIC_AUTH`** (**Settings → App-Level Environment
   Variables**) to `user:password` and tick **Encrypt**. While it still says `REPLACE_ME`, the
   websites refuse everyone.

4. Save. The app redeploys.
   - The first build takes 10–20 minutes, because all four components build.
   - The API applies database migrations before it starts.

**Later spec changes.** App Platform does not read `.do/app.yaml` on push. Change the spec in
**Settings → App Spec**, or run `doctl apps update <app-id> --spec .do/app.yaml`.

If you use `doctl`, first copy the encrypted `EV[…]` values from `doctl apps spec get <app-id>`
into the file. Otherwise the update overwrites the secrets with `REPLACE_ME`. The `EV[…]`
values are safe to commit.

## 5. DNS (once)

Per `email-setup.md`, the nameservers of `fitpack.rs` point to Cloudflare. In Cloudflare →
**DNS → Records**, add four **CNAME** records:

- `@`
- `app`
- `admin`
- `api`

Point each to the app's default address (`fitpack-xxxxx.ondigitalocean.app`, shown under
**Settings → Domains**). Set them all to **DNS only** (grey cloud).

- Cloudflare allows the CNAME on `@`.
- App Platform issues the HTTPS certificates itself. **Settings → Domains** shows each domain
  as **Active** within about 30 minutes.

Use these addresses, not `*.ondigitalocean.app`. Sign-in cookies are `SameSite=strict`, and
they only work when the API and the app share the domain `fitpack.rs`.

## 6. Data (once)

App → **Console** → component `api`. Choose one:

**Without demo data** (ADR 048), on a new, empty database. It asks for the administrator's e-mail and
password, and refuses a database that already has accounts:

```bash
pnpm db:setup
```

Then, in the admin: enter the kitchen's address and approve it (until then nobody can order), add
vans, drivers and the contact channels.

**With demo data**, for trying things out. Demo accounts are `*@fitpack.test`, with the
`SEED_DEV_PASSWORD` you chose:

```bash
pnpm db:seed
```

### Replacing a demo database with a clean one

Accounts and orders do not move to the new database.

1. Cluster → **Users & Databases**: add an empty database, e.g. `fitpack_live`. The old one stays as it
   is, as a backup.
2. App → **Settings → App Spec**: change `db_name` to the new name and save. The app deploys again and
   the API applies the migrations.
3. Run `pnpm db:setup` in the `api` console.

To go back, put the old `db_name` back.

**Close account sign-up:** sign in to `https://admin.fitpack.rs` as the administrator. Open
**Sistem › Funkcije**, switch **Otvaranje naloga** off, give a reason and save. New sign-ups on
the web and phone are then refused at once. Existing accounts keep working.

## 7. Check

1. `https://api.fitpack.rs/v1/health` shows `"status":"ok"`. `degraded` means Valkey is not
   reachable: check the VPC and `REDIS_URL`.
2. `https://app.fitpack.rs` shows the sign-in.
3. Sign in to the admin. Admin › Razvojno sanduče shows every e-mail the system "sent".
4. **Rate limit check:** sign in with a wrong password from two different networks (e.g.
   Wi-Fi and mobile data). If both count against the same limit, the API sees DigitalOcean's
   proxy instead of the visitor. Then `trust proxy` in `apps/api/src/app.factory.ts` needs
   adjusting.

The website pages fill in from the API within 5 minutes of the first start. They are built
before the API runs.

## Everyday

| Task                 | Where                                                      |
| -------------------- | ---------------------------------------------------------- |
| Deploy               | push or merge to `master`                                  |
| Logs                 | app → **Runtime Logs** (choose the component)              |
| Failed build         | app → **Activity** → the deployment → **Build Logs**       |
| Roll back            | app → **Activity** → an earlier deployment → **Rollback**  |
| Shell in a component | app → **Console**                                          |
| Database shell       | database → **Connection details** → `psql` command         |
| Change a variable    | app → **Settings** → component → **Environment Variables** |

Each push rebuilds all four components, even when only one changed.

## Going public later

1. Set `NODE_ENV=production` on the API. Real e-mail (ADR 031), payments, fiscalization, push
   and storage must be configured first.
2. Set `STAFF_MFA_REQUIRED=true`, and set `SITE_INDEXABLE=true` on `web`.
3. Open the sites: delete the app-level `SITE_BASIC_AUTH`, and switch **Otvaranje naloga** on in
   admin › Sistem › Funkcije.
4. Go through `docs/launch-readiness.md`.
5. Consider running deploys from CI: turn off `deploy_on_push` and deploy with
   `digitalocean/app_action` only after the CI workflow passes.
