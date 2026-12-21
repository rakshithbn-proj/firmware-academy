#!/usr/bin/env bash
# shellcheck disable=SC2317  # the final `exit` stops bash reading past main() if a rollback rewrites this file
# Deploy or update Firmware Academy on the VPS, with preflight checks, a pre-deploy database backup,
# a health gate and automatic rollback. Touches only the `firmware-academy` compose project.
#
#   cd /opt/firmware-academy && git fetch origin && git checkout --detach <commit> && deploy/deploy.sh
#
# Exit codes: 0 deployed and healthy · 1 preflight failed (nothing changed) · 2 rolled back.
# FA_SKIP_BUILD=1 deploys images already present locally (e.g. built elsewhere and loaded) instead of
# building on the server. FA_HOST overrides the public hostname; FA_HEALTH_TRIES (default 60, 3 s each)
# bounds the health gate; FA_PUBLIC_TRIES (default 12, 10 s each) bounds the public HTTPS check.
set -euo pipefail
cd "$(dirname "$0")"

# Everything runs inside main(), which bash parses completely before running: a rollback checks out an
# older commit, which can rewrite this file while it runs.
main() {

HOST="${FA_HOST:-learning.srv922449.hstgr.cloud}"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file app.env)
log() { echo "[deploy] $*"; }
fail() { echo "[deploy] PREFLIGHT FAILED: $*" >&2; exit 1; }

# ── Preflight: verify before changing anything ──────────────────────────────
[ -f app.env ] || fail "deploy/app.env is missing (copy app.env.example)"
[ "$(stat -c %a app.env)" = "600" ] || fail "app.env must be chmod 600"
grep -q 'generate-a-' app.env && fail "app.env still contains placeholder values"
for v in POSTGRES_PASSWORD SESSION_SECRET APP_PASSWORD_HASH RUNNER_TOKEN; do
  grep -Eq "^${v}=.{16,}" app.env || fail "$v is not set (or too short) in app.env"
done
command -v docker >/dev/null || fail "docker not installed"
docker compose version >/dev/null || fail "docker compose plugin not available"
docker network inspect root_default >/dev/null 2>&1 || fail "Traefik network root_default not found"
avail_mb=$(free -m | awk '/^Mem:/{print $7}')
if [ "${FA_SKIP_BUILD:-0}" = "1" ]; then
  for img in firmware-academy firmware-academy-runner; do
    docker image inspect "$img:latest" >/dev/null 2>&1 || fail "FA_SKIP_BUILD=1 but $img:latest is not present"
  done
else
  [ "$avail_mb" -ge 1200 ] || fail "only ${avail_mb} MB RAM available; building needs ~1.2 GB (or use FA_SKIP_BUILD=1)"
fi
disk_gb=$(df -BG --output=avail . | tail -1 | tr -dc 0-9)
[ "$disk_gb" -ge 5 ] || fail "only ${disk_gb} GB disk free; need 5 GB"
getent hosts "$HOST" >/dev/null || fail "DNS for $HOST does not resolve"
NEW=$(git rev-parse HEAD)
export GIT_SHA="$NEW" # build arg: baked into the image, served at /api/version
PREV=$(cat .deployed 2>/dev/null || true)
log "deploying ${NEW:0:12} (previous: ${PREV:-none})"

# ── Backup the database before migrations run ───────────────────────────────
umask 077
mkdir -p backups
running=$("${COMPOSE[@]}" ps --status running --services 2>/dev/null || true)
if grep -qx db <<<"$running"; then
  dump="backups/pre-deploy-$(date +%F-%H%M%S)-${PREV:0:7}.dump"
  # shellcheck disable=SC2016  # $POSTGRES_* must expand inside the db container, not here
  "${COMPOSE[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$dump"
  [ -s "$dump" ] || fail "backup $dump is empty"
  log "backup written: $dump ($(du -h "$dump" | cut -f1))"
fi

# ── Keep the images the running containers use, for rollback ────────────────
# (not :latest, which with FA_SKIP_BUILD=1 is already the new release)
for pair in app:firmware-academy runner:firmware-academy-runner; do
  svc=${pair%%:*} img=${pair#*:}
  docker image rm "$img:previous" >/dev/null 2>&1 || true
  cid=$("${COMPOSE[@]}" ps -q "$svc" 2>/dev/null || true)
  if [ -n "$cid" ]; then
    docker image tag "$(docker inspect -f '{{.Image}}' "$cid")" "$img:previous"
  fi
done
if [ "${FA_SKIP_BUILD:-0}" = "1" ]; then
  log "using prebuilt images"
  "${COMPOSE[@]}" up -d --no-build
else
  "${COMPOSE[@]}" build
  "${COMPOSE[@]}" up -d
fi

healthy() {
  for _ in $(seq 1 "${FA_HEALTH_TRIES:-60}"); do
    if "${COMPOSE[@]}" exec -T app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.json()).then(j=>process.exit(j.status==='ok'?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
      return 0
    fi
    sleep 3
  done
  return 1
}

# The commit the running app reports at /api/version (PW-02).
running_sha() {
  "${COMPOSE[@]}" exec -T app node -e "fetch('http://127.0.0.1:3000/api/version').then(r=>r.json()).then(j=>process.stdout.write(String(j.sha))).catch(()=>process.exit(1))" 2>/dev/null || echo unreachable
}

version_ok=0
if healthy; then
  live_sha=$(running_sha)
  if [ "$live_sha" = "$NEW" ]; then
    version_ok=1
    log "running commit verified: ${live_sha:0:12}"
  else
    log "VERSION MISMATCH: /api/version reports '${live_sha}', expected ${NEW} (image built from another commit?)"
  fi
fi

if [ "$version_ok" = 1 ]; then
  echo "$NEW" > .deployed
  log "healthy inside the container"
  # Traefik may still be obtaining the certificate on a first deploy: allow up to ~2 minutes.
  local public_ok=0
  for _ in $(seq 1 "${FA_PUBLIC_TRIES:-12}"); do
    if curl -fsS --max-time 10 "https://$HOST/api/health" >/dev/null 2>&1; then public_ok=1; break; fi
    sleep 10
  done
  if [ "$public_ok" = 1 ]; then
    log "healthy at https://$HOST (TLS via Traefik)"
    public_sha=$(curl -fsS --max-time 10 "https://$HOST/api/version" 2>/dev/null | sed -n 's/.*"sha":"\([0-9a-f]*\)".*/\1/p')
    if [ "$public_sha" = "$NEW" ]; then
      log "https://$HOST/api/version reports ${NEW:0:12}"
    else
      log "WARNING: https://$HOST/api/version reports '${public_sha:-nothing}', expected ${NEW:0:12} (proxy routing to an old container?)"
    fi
  else
    log "WARNING: container healthy but https://$HOST/api/health failed: check Traefik/DNS"
  fi
  docker image prune -f --filter "label=com.docker.compose.project=firmware-academy" >/dev/null
  find backups -name 'pre-deploy-*.dump' -mtime +30 -delete
  exit 0
fi

# ── Roll back ───────────────────────────────────────────────────────────────
log "health or version check failed; app logs:"
"${COMPOSE[@]}" logs --tail 80 app || true
if docker image inspect firmware-academy:previous >/dev/null 2>&1; then
  log "rolling back to the previous images"
  for img in firmware-academy firmware-academy-runner; do
    docker image inspect "$img:previous" >/dev/null 2>&1 && docker image tag "$img:previous" "$img:latest"
  done
  [ -n "$PREV" ] && git checkout --quiet --detach "$PREV"
  "${COMPOSE[@]}" up -d --no-build
  if healthy; then
    log "rollback healthy (${PREV:0:12})"
  else
    log "ROLLBACK UNHEALTHY: restore the backup (deploy/README.md)"
  fi
else
  log "first deployment failed; nothing to roll back to. Stack left running for inspection."
fi
exit 2
}

main "$@"; exit
