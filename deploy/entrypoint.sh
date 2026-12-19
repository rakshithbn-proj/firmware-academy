#!/bin/sh
# Apply migrations + curriculum seed, then start the Next.js server.
# Set SKIP_MIGRATIONS=1 to start the server only.
set -e
if [ "${SKIP_MIGRATIONS:-0}" != "1" ]; then
  node ./migrate.mjs
fi
exec node server.js
