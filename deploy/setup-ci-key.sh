#!/usr/bin/env bash
# Creates the SSH key GitHub Actions deploys with, limited to deploying this repository (ADR-053).
# Run on the VPS, after install.sh:
#
#   curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/setup-ci-key.sh | sudo bash
#
# Prints the four secrets for the GitHub environment `production`. The private key is not kept on the server.
# Running it again replaces the key: earlier ones (comment "github-deploy") stop working. Other keys are kept.
#
# Testing overrides: FA_DIR, FA_GATE, FA_SSH_DIR, FA_HOST_KEY.
set -euo pipefail

die() { echo "[setup-ci-key] ERROR: $*" >&2; exit 1; }

main() {
  local dir="${FA_DIR:-/opt/firmware-academy}" gate="${FA_GATE:-/usr/local/sbin/firmware-academy-deploy}"
  local ssh_dir="${FA_SSH_DIR:-/root/.ssh}" host_key="${FA_HOST_KEY:-/etc/ssh/ssh_host_ed25519_key.pub}"
  local host="${FA_HOST:-learning.srv922449.hstgr.cloud}" tmp auth

  [ "$(id -u)" = 0 ] || die "run this as root (sudo bash)"
  [ -d "$dir/.git" ] || die "$dir not found: run install.sh first"
  [ -f "$host_key" ] || die "$host_key not found"

  umask 077
  tmp=$(mktemp -d)
  # shellcheck disable=SC2064  # expand now: tmp is local to main
  trap "rm -rf '$tmp'" EXIT

  git -C "$dir" fetch --quiet origin
  git -C "$dir" show origin/main:deploy/ci-gate.sh > "$tmp/gate"
  install -m 755 "$tmp/gate" "$gate"

  ssh-keygen -q -t ed25519 -N "" -C github-deploy -f "$tmp/key"
  mkdir -p "$ssh_dir"
  auth="$ssh_dir/authorized_keys"
  touch "$auth"
  # awk also ends the last line with a newline if it had none.
  awk '!/ github-deploy[[:space:]]*$/' "$auth" > "$tmp/auth"
  echo "restrict,command=\"$gate $dir\" $(cat "$tmp/key.pub")" >> "$tmp/auth"
  cat "$tmp/auth" > "$auth"
  chmod 600 "$auth"

  cat <<EOF

GitHub > Settings > Environments > production > Environment secrets:

VPS_HOST
$host

VPS_USER
root

VPS_KNOWN_HOSTS
$host $(cut -d' ' -f1,2 "$host_key")

VPS_SSH_KEY (one long line)
$(base64 -w0 "$tmp/key")

This key can only deploy Firmware Academy. It is not saved on this server.
EOF
}

main "$@"; exit
