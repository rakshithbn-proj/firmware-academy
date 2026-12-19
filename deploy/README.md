# Deployment runbook (prepared — not yet executed)

> **Status:** nothing in this folder has been applied to the VPS. Deployment requires the owner's
> explicit approval. Claude must not SSH into or modify production without it.

Target: Ubuntu VPS (4 GB RAM) with an existing Docker Compose + Traefik stack.

| Setting | Value |
|---|---|
| URL | `https://learning.srv922449.hstgr.cloud` |
| Traefik network | `root_default` (external) |
| Cert resolver | `mytlschallenge` |
| Entrypoint | `websecure` (verify against the existing Traefik config) |
| App memory limit | 512 MB · DB memory limit 384 MB |

## What runs

- `app` — the Next.js standalone server (non-root, port 3000, healthcheck `/api/health`).
  On start it runs `migrate.mjs` (SQL migrations + idempotent curriculum seed), then the server.
- `db` — PostgreSQL 16 on a private `internal` network only. No published ports; not reachable
  from Traefik or the internet. Data in the `fa_pgdata` volume.

## First deployment

```bash
# 1. On the VPS (as a user in the docker group)
sudo mkdir -p /opt/firmware-academy && sudo chown "$USER" /opt/firmware-academy
git clone https://github.com/rakshithbn-proj/firmware-academy /opt/firmware-academy
cd /opt/firmware-academy/deploy

# 2. Secrets — this file stays on the server
cp app.env.example app.env && chmod 600 app.env
#    - POSTGRES_PASSWORD / SESSION_SECRET: long random strings
#      node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
#    - APP_PASSWORD_HASH: generate without installing Node on the host:
docker build -t firmware-academy:latest ..   # also used by compose below
docker run --rm -it --entrypoint node firmware-academy:latest -e '
  const c=require("crypto");const rl=require("readline").createInterface({input:process.stdin,output:process.stderr});
  rl.question("Password: ",p=>{const s=c.randomBytes(16);c.scrypt(p.normalize("NFKC"),s,64,{N:32768,r:8,p:1,maxmem:67108864},(e,k)=>{
  console.log("APP_PASSWORD_HASH=scrypt:32768:8:1:"+s.toString("base64url")+":"+k.toString("base64url"));rl.close();});});'
#    - ANTHROPIC_API_KEY, AI_MOCK=0, AI_MONTHLY_BUDGET_USD

# 3. Start
docker compose -f docker-compose.prod.yml --env-file app.env up -d --build
docker compose -f docker-compose.prod.yml --env-file app.env logs -f app   # expect "[migrate] ..." then "Ready"

# 4. Verify
curl -fsS https://learning.srv922449.hstgr.cloud/api/health    # {"status":"ok"}
```

## Updating

```bash
cd /opt/firmware-academy && git pull --ff-only
cd deploy && docker compose -f docker-compose.prod.yml --env-file app.env up -d --build
docker image prune -f
```

Migrations run automatically on container start and are forward-only. Build on the VPS uses
~1 GB RAM briefly; if memory is tight, build in GitHub Actions and pull an image instead (future
work: push to GHCR — needs owner approval for package publishing).

## Backups

Nightly logical backup, 14-day retention (add to the host crontab):

```cron
15 3 * * * cd /opt/firmware-academy/deploy && mkdir -p backups && docker compose -f docker-compose.prod.yml --env-file app.env exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > backups/fa-$(date +\%F).dump && find backups -name 'fa-*.dump' -mtime +14 -delete
```

Restore:

```bash
docker compose -f docker-compose.prod.yml --env-file app.env exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/fa-YYYY-MM-DD.dump
```

`deploy/backups/` and `deploy/app.env` are git-ignored — never commit them.

## Rollback

```bash
git checkout <previous-good-commit>
docker compose -f docker-compose.prod.yml --env-file app.env up -d --build
```

Schema migrations are additive by convention; if a migration must be reverted, restore the
backup taken before the deploy.

## Security checklist

- [ ] `app.env` is `chmod 600`, owned by the deploy user, not in git.
- [ ] `db` has no `ports:` and is only on `internal`.
- [ ] Traefik terminates TLS with `mytlschallenge`; app sends HSTS.
- [ ] Strong unique password; login is rate-limited per IP (5 failures / 15 min).
- [ ] `AI_MONTHLY_BUDGET_USD` set; also set a spend limit in the Anthropic Console.
- [ ] Rotate `SESSION_SECRET` to sign out all devices.
