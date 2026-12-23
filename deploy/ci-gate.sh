#!/usr/bin/env bash
# The only thing the GitHub Actions SSH key can run (ADR-053). setup-ci-key.sh copies this file to
# /usr/local/sbin/firmware-academy-deploy and names it as the key's forced command in authorized_keys, so sshd
# runs it whatever the client asks for. The request must be exactly "deploy <40-character commit on main>".
#
# Usage (from authorized_keys): firmware-academy-deploy <repository directory>
set -euo pipefail

main() {
  local dir="$1" request="${SSH_ORIGINAL_COMMAND:-}" sha
  if [[ ! "$request" =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
    echo "[ci-gate] refused: this key can only deploy Firmware Academy" >&2
    exit 126
  fi
  sha="${BASH_REMATCH[1]}"

  cd "$dir"
  git fetch --quiet origin
  if ! git merge-base --is-ancestor "$sha" origin/main 2>/dev/null; then
    echo "[ci-gate] refused: $sha is not on main" >&2
    exit 126
  fi
  git checkout --quiet --detach "$sha"
  exec deploy/deploy.sh </dev/null
}

main "$@"; exit
