# Deployment runbook

> **Status:** live at https://learning.srv922449.hstgr.cloud since 2026-12-20 (installed with `install.sh`). This repository is public:
> `deploy/app.env`, `deploy/backups/` and `deploy/.deployed` stay on the server and are git-ignored.

Target: Ubuntu VPS (4 GB RAM) with an existing Docker Compose + Traefik stack. The stack is the
separate compose project `firmware-academy`; it adds containers, one volume and two private
networks, and joins the existing `root_default` network. It never edits Traefik or other apps.

| Setting | Value |
|---|---|
| URL | `https://learning.srv922449.hstgr.cloud` |
| Traefik network | `root_default` (external, must already exist) |
| Cert resolver | `mytlschallenge` |
| Entrypoint | `websecure` (check against the existing Traefik config on the first deploy) |
| Memory limits | app 512 MB · db 384 MB · runner 256 MB (total ≤ 1.15 GB) |

## What runs

| Service | What it is | Networks |
|---|---|---|
| `app` | Next.js standalone server, non-root, healthcheck `/api/health`. On start it runs `migrate.mjs` (SQL migrations + idempotent curriculum seed), then the server. | `internal`, `sandbox`, `root_default` |
| `db` | PostgreSQL 16, data in the `fa_pgdata` volume. No published ports. | `internal` |
| `runner` | Isolated C compiler/runner for coding exercises: read-only root, tmpfs `/work`, all capabilities dropped, uid 65534, 64 pids, 256 MB, 0.5 CPU, no internet. See [docs/EXECUTION.md](../docs/EXECUTION.md). | `sandbox` (internal-only) |

Only `app` is reachable from Traefik. `db` and `runner` are not reachable from the internet, and
`runner` cannot reach anything except the app.

## Easiest: one command

Open the server's terminal (Hostinger: VPS → Browser terminal) and paste:

```bash
curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/install.sh | sudo bash
```

It asks for the password you want for the app and, optionally, an Anthropic API key (press Enter
to skip; AI stays off). Everything else happens on its own:

- clones the repo to `/opt/firmware-academy`;
- generates the database password, session secret and runner token **on the server**, so they never
  leave it, and writes `deploy/app.env` (mode 600);
- runs `deploy/deploy.sh`: preflight checks, build, health gate, automatic rollback.

**To update later, paste the same command.** It pulls the latest `main`, keeps `app.env`, backs up
the database and redeploys. Keep `deploy/app.env`: the database volume was created with its
password, so a new file with new secrets cannot open the existing database.

To change the password later, create a recovery code in Settings and use "Forgot password?" on the sign-in page.
Without a code, run `docker run --rm -it --entrypoint node firmware-academy:latest`
with the snippet under "First deployment (manual)" below, put the new `APP_PASSWORD_HASH` in
`deploy/app.env`, and paste the install command again. A changed `APP_PASSWORD_HASH` always wins over a
password set in the app, and cancels its recovery code.

## First deployment (manual)

```bash
# 1. On the VPS (as a user in the docker group)
sudo mkdir -p /opt/firmware-academy && sudo chown "$USER" /opt/firmware-academy
git clone https://github.com/rakshithbn-proj/firmware-academy /opt/firmware-academy
cd /opt/firmware-academy/deploy

# 2. Secrets: this file stays on the server
cp app.env.example app.env && chmod 600 app.env
rnd() { openssl rand -base64 48 | tr -d '\n/+=' | cut -c1-48; }
#    POSTGRES_PASSWORD, SESSION_SECRET, RUNNER_TOKEN: one `rnd` value each (different values)
#    APP_PASSWORD_HASH: generate with the app image (no Node needed on the host):
docker build -t firmware-academy:latest ..
docker run --rm -it --entrypoint node firmware-academy:latest -e '
  const c=require("crypto");const rl=require("readline").createInterface({input:process.stdin,output:process.stderr});
  rl.question("Password: ",p=>{const s=c.randomBytes(16);c.scrypt(p.normalize("NFKC"),s,64,{N:32768,r:8,p:1,maxmem:67108864},(e,k)=>{
  console.log("APP_PASSWORD_HASH=scrypt:32768:8:1:"+s.toString("base64url")+":"+k.toString("base64url"));rl.close();});});'
#    ANTHROPIC_API_KEY + AI_MOCK=0 + AI_MONTHLY_BUDGET_USD (leave the key empty to run without AI)
#    GITHUB_TOKEN (optional, read-only, no scopes): raises the source explorer's rate limit

# 3. Deploy (preflight, build, start, health gate)
./deploy.sh
```

Without `ANTHROPIC_API_KEY` the app runs with AI **off**: lessons, quizzes, flashcards, studio,
exercises and explorer work; the tutor answers from lesson text and AI buttons are disabled.

## `deploy.sh`

```bash
cd /opt/firmware-academy && git fetch origin && git checkout --detach <commit> && deploy/deploy.sh
```

1. **Preflight**, before changing anything (exit 1 on failure): `app.env` exists, is `chmod 600`,
   has no placeholder values, and the four secrets are at least 16 characters; docker + compose
   present; `root_default` exists; ≥ 1.2 GB RAM free for the build; ≥ 5 GB disk; DNS resolves.
2. **Backup**: if the database is running, `pg_dump -Fc` to `backups/pre-deploy-<date>-<commit>.dump`
   (mode 0600). An empty dump aborts the deploy. Pre-deploy dumps older than 30 days are pruned.
3. **Remember the running images** as `:previous` (the images the containers actually use).
4. **Build and start** (`compose build` + `up -d`). `FA_SKIP_BUILD=1` starts images that are already
   loaded instead of building, for when RAM is tight.
5. **Health gate**: `/api/health` inside the app container must report `ok` within 3 minutes
   (`FA_HEALTH_TRIES`, 3 s each). Then the public URL is checked for up to 2 minutes
   (`FA_PUBLIC_TRIES`, 10 s each; a first deploy waits for Traefik to obtain the certificate). A
   failure there is a warning (Traefik/DNS), not a rollback.
6. **Rollback** if the gate fails (exit 2): re-tag `:previous`, check out the previous commit,
   `up -d --no-build`, check health again. If even that fails, restore the backup (below).

On success the commit is written to `deploy/.deployed` and dangling images of this project are pruned.

Rehearsed in a cloud container against a real Traefik v3.6 with these exact labels (first deploy,
update with backup, broken release rolled back, backup restored into a scratch database, security
headers through Traefik). CI runs the same deploy/update/rollback sequence on every push.

## Deploying from GitHub Actions

`.github/workflows/deploy.yml` runs `deploy.sh` over SSH. **Every merge into `main` deploys by itself** once CI
passes on `main` (ADR-055). To redeploy or go back to an older commit: Actions → Deploy → Run workflow. It refuses commits
that are not on `main` or have no green CI run, and checks the public URL afterwards. To pause automatic deploys: Actions →
Deploy → ⋯ → Disable workflow (this also disables the button). One-time owner setup:

1. On the VPS, as root:
   `curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/setup-ci-key.sh | sudo bash`
   It creates a key that can only deploy this app, and prints four values. The private key is not kept on the server.
2. GitHub → Settings → Environments → **production**: allow only the `main` branch, and add the four values as environment
   **secrets** (not variables): `VPS_HOST`, `VPS_USER`, `VPS_KNOWN_HOSTS`, `VPS_SSH_KEY`.

What the key can do: sshd always runs `deploy/ci-gate.sh` (installed as `/usr/local/sbin/firmware-academy-deploy`), which accepts
only `deploy <commit on main>`. No shell, file copy or port forwarding. The code on `main` still runs as root during a deploy, so
protect that branch. Run the script again to replace the key, or after `ci-gate.sh` changes. To revoke the key, delete the
line ending in `github-deploy` from `/root/.ssh/authorized_keys`.

## Backups

Nightly logical backup with 14-day retention (add to the deploy user's crontab):

```cron
15 3 * * * umask 077; cd /opt/firmware-academy/deploy && mkdir -p backups && docker compose -f docker-compose.prod.yml --env-file app.env exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > backups/fa-$(date +\%F).dump && find backups -name 'fa-*.dump' -mtime +14 -delete
```

These backups are on the same disk as the database. Copy them off the server too (any storage you
already use); that part is an owner decision.

Restore (into the running stack):

```bash
docker compose -f docker-compose.prod.yml --env-file app.env exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/fa-YYYY-MM-DD.dump
```

Test a backup without touching the live database:

```bash
C="docker compose -f docker-compose.prod.yml --env-file app.env"
$C exec -T db sh -c 'createdb -U "$POSTGRES_USER" restore_test && pg_restore -U "$POSTGRES_USER" -d restore_test --no-owner' < backups/fa-YYYY-MM-DD.dump
$C exec -T db sh -c 'psql -U "$POSTGRES_USER" -d restore_test -c "select count(*) from lesson"; dropdb -U "$POSTGRES_USER" restore_test'
```

## Manual rollback

`deploy.sh` rolls back on its own. To go back to an older release later:

```bash
cd /opt/firmware-academy && git checkout --detach <good-commit> && deploy/deploy.sh
```

Migrations are forward-only and additive by convention. If a migration must be reverted, restore
the pre-deploy dump taken before that release.

## Removing the app

```bash
cd /opt/firmware-academy/deploy && docker compose -f docker-compose.prod.yml --env-file app.env down
# add -v only if you also want to delete the database volume (irreversible)
```

## Security checklist

- [ ] `app.env` is `chmod 600`, owned by the deploy user, not in git (`deploy.sh` enforces 600).
- [ ] `db` has no `ports:` and is only on `internal`; `runner` only on `sandbox` (internal).
- [ ] Traefik terminates TLS with `mytlschallenge`; the app sends HSTS, CSP, frame-deny.
- [ ] Strong unique password; login is rate-limited per IP (5 failures / 15 min).
- [ ] `AI_MONTHLY_BUDGET_USD` set; also set a spend limit in the Anthropic Console.
- [ ] `RUNNER_TOKEN` random and different from the other secrets.
- [ ] Rotate `SESSION_SECRET` to sign out all devices.
