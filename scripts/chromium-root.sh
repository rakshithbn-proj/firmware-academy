#!/bin/sh
# Pre-installed Chromium for skill scripts that take CHROME_PATH. The cloud container runs as root, where Chromium needs --no-sandbox.
exec /opt/pw-browsers/chromium --no-sandbox "$@"
