#!/usr/bin/env bash
# Stop: lint and typecheck before Claude finishes, but only when this branch's code has changed since the last check.
cd "$CLAUDE_PROJECT_DIR" || exit 0
[ -d node_modules ] || exit 0

base=$(git merge-base HEAD origin/main 2>/dev/null || git rev-parse HEAD) || exit 0
code=('*.ts' '*.tsx' '*.mts' '*.js' '*.mjs' package.json tsconfig.json)
changed=$(git diff "$base" -- "${code[@]}"; git ls-files -z --others --exclude-standard -- "${code[@]}" | xargs -0r sha256sum)
[ -n "$changed" ] || exit 0

# Each state of the code is checked once, so a failure Claude can't fix never loops.
state=node_modules/.cache/claude-stop-check
hash=$(printf %s "$changed" | sha256sum)
[ "$hash" = "$(cat "$state" 2>/dev/null)" ] && exit 0
mkdir -p "$(dirname "$state")" && printf '%s\n' "$hash" >"$state"

# Side by side: about 10 seconds instead of 20.
if ! out=$( (npm run -s lint & lint=$!; npm run -s typecheck; types=$?; wait "$lint" && [ "$types" = 0 ]) 2>&1); then
  { echo "Lint or typecheck failed. Fix it, or tell the owner why it can't be fixed now:"; tail -n 40 <<<"$out"; } >&2
  exit 2
fi
