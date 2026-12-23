# Isolated C/C++ runner for Firmware Academy exercises. See docs/EXECUTION.md.
# Ubuntu base: gcc, g++ and their headers + a small Node to serve HTTP (no npm dependencies).
ARG BASE_IMAGE=ubuntu:24.04
FROM ${BASE_IMAGE}
RUN apt-get update \
 && apt-get install -y --no-install-recommends gcc g++ libc6-dev nodejs util-linux \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /runner
COPY server.mjs lib.mjs confine.c ./
# confine: syscall allowlist for submitted programs. node without read permission is non-dumpable, so programs
# with the same uid can't read the server's environment (the token) from /proc.
RUN gcc -O2 -Wall -Wextra -Werror -fPIE -pie -o confine confine.c && rm confine.c && chmod 0711 "$(readlink -f /usr/bin/node)"
# Unprivileged user; the work dir is a tmpfs mounted at run time (read-only root fs).
USER 65534:65534
ENV RUNNER_PORT=8080 RUNNER_WORKDIR=/work RUNNER_CONFINE=/runner/confine
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD ["node", "-e", "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.mjs"]
