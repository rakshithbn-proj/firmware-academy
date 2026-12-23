# Code execution architecture

Coding exercises compile and run **untrusted C and C++** written in the browser. The web app never does
this itself; it forwards the code to a separate **runner** service that exists only to be
disposable.

```
browser ──(server action, session cookie)──▶ app ──HTTP + bearer token──▶ runner
                                              │        (sandbox network,            │
                                              │         internal: no egress)        ├─ gcc -std=c11 … solution.c tests.c
                                              │                                     │  or g++ -std=c++20 … tests.cpp
                                              ▼                                      └─ ./prog under prlimit + timeout
                                          Postgres (submissions, drafts, XP)
```

## Components

| Piece | File | Role |
|---|---|---|
| Exercise bank | `src/lib/db/seed/exercises-content.ts` | Hand-written prompts, starter code, test harness, reference solution, hints. Seeded into the `exercise` table. |
| Server action | `src/app/(app)/exercises/[slug]/actions.ts` | `requireSession()`, zod-validates slug and code (≤ 64 KiB), loads the **tests from the database** (the browser never supplies them), calls the runner, records the submission. |
| Runner client | `src/lib/db/queries/exercises.ts` → `runOnRunner` | `fetch` to `RUNNER_URL/run` with `Authorization: Bearer RUNNER_TOKEN`, 60 s timeout. If `RUNNER_URL`/`RUNNER_TOKEN` are unset the UI says so and saves the draft; nothing runs locally. |
| Runner | `runner/server.mjs`, `runner/lib.mjs` | Node built-ins only (no npm dependencies). One job at a time; 128 KiB request limit; constant-time token check. |
| Image | `runner/Dockerfile` | Ubuntu + gcc, g++ and headers + Node, runs as `65534:65534` (nobody). |

## Languages

| `exercise.language` | Learner's file | Compiled as |
|---|---|---|
| `c` (default) | `solution.c` | `gcc -std=c11 -O1 -Wall -Wextra`, linked with `tests.c` |
| `cpp` | `solution.hpp` | `g++ -std=c++20 -fno-exceptions -fno-rtti -O1 -Wall -Wextra tests.cpp`; the harness includes the header |

The language comes from the database, never from the browser. The runner rejects any other value (400).

## Limits (defence in depth)

**Per job** (`runner/lib.mjs`):

- Fresh temp directory per job, deleted afterwards.
- Compile: `prlimit --cpu=10 --as=512 MiB`, 15 s wall clock.
- Run: under `confine` (`runner/confine.c`), a launcher that installs a **syscall allowlist** and then starts the
  program. Allowed: memory, reading files, writing to open descriptors, clocks, exit. Everything else returns
  `EPERM`: sockets, new processes, exec of anything else, signals to others, ptrace, creating or writing files.
  If the filter can't be installed, the program doesn't start.
- Run limits: `prlimit --cpu=2 --as=64 MiB --fsize=1 MiB --nproc=1`, 3 s wall clock (`RUNNER_TIMEOUT_MS`),
  started in its own process group, and the whole group is `SIGKILL`ed on timeout.
- Output capped at 16 KiB.
- Results come from `PASS`/`FAIL` lines printed by the test harness; status is one of
  `passed | failed | compile_error | runtime_error | timeout`.

**Sanitizer mode** ("Memory checks" in the UI, `sanitize: true` in the job) adds AddressSanitizer and
UndefinedBehaviorSanitizer and stops at the first error. ASan reserves terabytes of address space, so
`--as` can't apply; the container's 256 MB limit bounds memory instead, and the submitted program is marked as
the first to be killed. Leak checking is off because it needs `ptrace`.

**Per container** (`deploy/docker-compose.prod.yml`):

- `read_only: true` root filesystem; writable `tmpfs` only at `/work` (64 MiB, `exec` so compiled
  programs can run) and `/tmp` (16 MiB).
- `cap_drop: [ALL]`, `no-new-privileges`, `user: 65534:65534`.
- `deploy.resources.limits`: 64 pids, 256 MB memory, 0.5 CPU.
- Attached only to the `sandbox` network, declared `internal: true`: no route to the internet,
  Traefik or the database. The app joins `sandbox` as well as its normal networks so it can reach
  `http://runner:8080`; the runner is never published through Traefik.

- `node` has no read permission in the image, which makes the server process non-dumpable: programs with the same uid
  can't read `RUNNER_TOKEN` from `/proc/1/environ`.
- The seccomp profile of the container itself is Docker's default. Node and gcc need most of it; `confine` is what
  restricts the untrusted program (ADR-045).

`RLIMIT_NPROC` counts every process and thread the user owns, not just the job's, so it is applied
only to the submitted program (which never needs to fork); the compile step needs gcc to start
`cc1`, `as` and `ld`, and is bounded by the container's pids limit instead. `--nproc=1` is effective
because the job runs as the unprivileged container user. **Run outside a
container as root (as the E2E suite does on a CI machine), the runner is not a sandbox**: it is for
tests only. Without `RUNNER_CONFINE` it also has no syscall allowlist, and says so when it starts.

## Verification

- `tests/integration/runner.test.ts`: every reference solution passes with no compiler warnings
  and at least 4 checks; every starter fails; timeout, crash, compile error and output-cap paths; HTTP
  401 without the token and 413 for oversized bodies.
- `tests/e2e/platform.spec.ts`: failing run → passing run → XP → draft persisted, through the real
  runner process.
- CI `docker` job: builds `runner/Dockerfile`, starts it with the production flags and
  `--network none`, then pipes `runner/smoke.cjs` into it. That checks:
  - a correct C program and a C++20 program pass;
  - `fork()` is refused;
  - `connect()` to the internet fails;
  - a 200 MB allocation is refused;
  - an infinite loop times out;
  - writing to the root filesystem fails;
  - the allowlist refuses `socket`, `kill`, exec, `ptrace`, `io_uring` and creating files, all with `EPERM`;
  - the server's environment is unreadable;
  - sanitizer mode passes a correct program and reports a use-after-free.

  The same checks were run by hand in a development container with the hardened flags on an
  `internal` Docker network.

## Operating it

- Generate `RUNNER_TOKEN` with `openssl rand -hex 32` and put it in **both** the app and runner
  environment (see `deploy/app.env.example`). Never commit it.
- Runner logs contain no code, only status lines. Submissions (code and output) are stored in the app
  database and are part of the normal backups.
- To disable code execution, remove `RUNNER_URL` from the app environment: exercises stay
  readable, hints and solutions still work, and the UI explains that tests can't run.

## Not supported (on purpose)

- Languages other than C11 and C++20, stdin, multiple files, and network or filesystem APIs in exercises.
- Running hardware-specific code: exercises model registers as plain memory so they are portable
  and testable on the host. That is how much real firmware unit testing works too.
