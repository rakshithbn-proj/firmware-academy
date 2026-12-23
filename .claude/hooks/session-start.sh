#!/usr/bin/env bash
# SessionStart: get a cloud session ready to work. All set-up logic lives in scripts/dev-setup.sh.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

# Not printed: output of this hook goes into Claude's context, and dev-setup prints the dev password.
log="${TMPDIR:-/tmp}/firmware-academy-setup.log"
if bash scripts/dev-setup.sh >"$log" 2>&1; then
  echo "Dev environment is ready (scripts/dev-setup.sh ran: dependencies, Postgres, migrations, seed)."
else
  echo "scripts/dev-setup.sh FAILED. Read $log and fix the cause before running tests."
fi
