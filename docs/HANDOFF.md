# Handoff — state of the work and how to continue

Last updated: 2026-12-20. Read this first in a new session, together with `CLAUDE.md`,
`docs/PROGRESS.md` (history) and `docs/CURRICULUM.md` (generated coverage matrix).

## 1. Where things stand

**Production.** The app is live at https://learning.srv922449.hstgr.cloud. The owner installed it on
the VPS with the one-command installer (`deploy/install.sh`). Content changes reach the live site
only when the owner runs the same command again on the VPS:

```bash
curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/install.sh | sudo bash
```

Re-running updates the checkout, keeps `app.env` (secrets live only on the server), takes a database
backup and redeploys with automatic rollback. Claude must not touch the VPS, Docker/Traefik or DNS
without the owner's explicit approval for that specific action (CLAUDE.md hard rule 2). The owner has
also declined SSH access and probing of the VPS or their computer: do not ask for or attempt either.

**Curriculum: 65 / 104 lessons complete** ("complete" = hand-written lesson + hand-written check).

| # | Track (slug) | Complete | State |
|---|---|---|---|
| 1 | Advanced Embedded C/C++ (`embedded-c`) | 20 / 20 | Done (PR #6, merged) |
| 2 | ARM and SoC Architecture (`arm-soc`) | 21 / 21 | Done (PR #7, merged) |
| 3 | Embedded Linux and Device Drivers (`embedded-linux`) | 14 / 22 | Batch 1 on branch, see §2 |
| 4 | GPU and Semiconductor Firmware (`gpu-semiconductor`) | 2 / 9 | Partial |
| 5 | Automotive System Design (`automotive`) | 3 / 14 | Partial |
| 6 | Avionics System Design (`avionics`) | 3 / 11 | Partial |
| 7 | Senior Interview Preparation (`interview-prep`) | 2 / 7 | Partial |

Never describe a partial track as complete (owner's curriculum rule).

## 2. Work in flight

Branch `claude/jolly-bohr-27rao6`, based on `main` at `1921b97` (PR #7 merge), carries one
unmerged commit: **Embedded Linux batch 1** (8 lessons + checks):

`embedded-linux-boot-flow`, `yocto-and-buildroot`, `kernel-coding-rules`, `ioctl-mmap-poll`,
`linux-device-model`, `devm-managed-resources`, `kernel-timers-and-workqueues`,
`i2c-spi-client-drivers`.

Checked: `npm run verify` before committing; every kernel example built as an out-of-tree module
with `W=1` against Ubuntu 6.17 headers (compile-only; the sandbox kernel cannot load modules).
Not yet run on this commit: `npm run test:e2e` and the 375 px rendering check.

**Next steps for this branch:**
1. `npm run test:e2e`; spot-check rendering of the new lessons on a phone viewport (§5).
2. Either open the PR now, or first write Embedded Linux batch 2 (the 8 lessons below) on the same
   branch so the PR completes the track.
3. Open a PR into `main` (title like "Lessons: complete the Embedded Linux track"), subscribe to its
   activity, set a safety-net check-in, and merge with squash once CI (`verify` + `docker`) is green.
   The owner's standing directive authorises merging Claude's own PRs on green CI.
4. After merging: unsubscribe, delete the check-in, reset the branch:
   `git fetch origin main && git checkout -B claude/jolly-bohr-27rao6 origin/main && git push --force-with-lease`.

## 3. Lessons still to write (39)

- **Embedded Linux (8):** `gpio-pinctrl-regmap`, `iio-and-input`, `linux-dma-api`,
  `memory-for-drivers`, `pcie-driver-basics`, `kernel-debugging-tracing`, `oops-analysis`,
  `preempt-rt-latency`
- **GPU and Semiconductor (7):** `gpu-command-submission`, `gpu-memory-management`,
  `gpu-microcontrollers`, `firmware-signing-and-security`, `pre-silicon-validation`,
  `post-silicon-bringup`, `dft-fuses-production`
- **Automotive (11):** `vehicle-ee-architecture`, `autosar-classic`, `autosar-adaptive`,
  `automotive-ethernet`, `lin-and-flexray`, `firmware-safety-mechanisms`, `sotif-iso-21448`,
  `iso-21434-cybersecurity`, `ecu-secure-boot-hsm`, `vehicle-ota-updates`, `can-bootloader-flashing`
- **Avionics (8):** `federated-vs-ima`, `redundancy-and-voting`, `do-254-hardware`,
  `arp4754a-arp4761`, `mil-std-1553`, `afdx-arinc-664`, `deterministic-scheduling-wcet`,
  `coding-standards-static-analysis`
- **Interview prep (5):** `interview-concurrency-questions`, `interview-debugging-scenarios`,
  `design-practice-data-logger`, `senior-behavioural-interviews`,
  `technical-leadership-design-reviews`

Each lesson's title, summary and objectives are in `src/lib/db/seed/curriculum/<track>.ts`. Cover
every objective. List what is left at any time with:

```bash
npx tsx -e 'import { curriculumOutline } from "./src/lib/db/seed/curriculum"; import fs from "node:fs";
for (const t of curriculumOutline) for (const m of t.modules) for (const l of m.lessons)
  if (!fs.existsSync(`content/lessons/${l.slug}.md`)) console.log(t.slug, l.slug, "|", l.objectives.join(" / "));'
```

## 4. How to add a lesson (the process used for tracks 1–3)

1. **Lesson text**: `content/lessons/<slug>.md`. Must start with `## ` (no H1; the page supplies
   the title), balanced code fences, about 80–130 lines. Style: plain explanatory prose, tables
   for comparisons, real code, a "common failures / debugging" section where it fits. Fence
   languages in use: `c`, `cpp`, `dts`, `sh`, `text`, `make`, `ld`, `gdb`, `yaml`.
2. **Check**: append an entry to `src/lib/db/seed/quizzes/<track>.ts` (exported
   `Record<slug, QuizQuestion[]>`) with at least 5 questions:
   `{ question, choices: [4 strings], answerIndex, explanation }`. The seed shuffles choices
   deterministically, so putting the right answer at index 1 everywhere is fine. Explanations
   should teach, not just restate the answer. Insert before the file's final `};`.
3. **Time estimate**: add `estMinutes` (16–22 typical) after the lesson's `objectives` array in the
   curriculum file, unless one is already there.
4. `npm run coverage` regenerates `docs/CURRICULUM.md` (CI fails if it is stale).
5. Update the counts in `README.md` ("N lessons are complete … The other M are") and in
   `docs/PROGRESS.md` (coverage table + a dated log entry).
6. `npm run check:secrets`, `npm run verify`, `npm run test:e2e`. For lessons with wide tables or
   diagrams, check rendering at 375 px (§5).
7. Commit with an area prefix, e.g. `content(embedded-linux): …`, ending with the attribution
   lines the session specifies.
8. Run `npm run db:seed` if you want the local dev database to show the new content.

**Accuracy rules.** No fabricated citations, part numbers or API names. Verify claims by
compiling and running examples wherever possible (§6). When unsure of a detail, write it more
generally rather than guess. Reviewing every number in a lesson (arithmetic in examples, register
values, timing figures) caught real errors during tracks 1–3.

**Tests that need a planned lesson** take one from `plannedLessonSlugs()` in
`tests/support/planned.ts`, so writing lessons no longer breaks them. When the last planned lessons
are written, `learning.spec.ts` (AI lesson generation) and `ai-off.spec.ts` will need a different
fixture (they need at least two planned lessons); the helper throws a clear error when that happens.

## 5. Local preview and rendering check

```bash
bash scripts/dev-setup.sh                 # starts Postgres, migrates, seeds, writes .env.local
npm run build && npm run db:seed
set -a && . ./.env.local && set +a && npx next start -p 3400
```

Log in with `E2E_PASSWORD` from `.env.local`. With Playwright (pre-installed), use the `Pixel 7`
device and set `NO_PROXY="localhost,127.0.0.1,$NO_PROXY"`; check that
`document.documentElement.scrollWidth - innerWidth` is 0 on each new lesson (code blocks and
tables scroll inside themselves). After a rebuild, stop the old `next-server` by its PID first, or
it keeps serving deleted CSS.

## 6. Verification harnesses (sandbox setup, not in the repo)

**Cortex-M register code** (used for ARM lessons): fetch CMSIS and ST headers into a scratch
directory and compile with clang:

```bash
mkdir -p /tmp/cmsis && cd /tmp/cmsis
for f in core_cm4.h core_cm7.h cmsis_version.h cmsis_compiler.h cmsis_gcc.h cmsis_armclang.h mpu_armv7.h cachel1_armv7.h; do
  curl -fsSLO https://raw.githubusercontent.com/ARM-software/CMSIS_5/develop/CMSIS/Core/Include/$f; done
for f in stm32f4xx.h stm32f407xx.h system_stm32f4xx.h; do
  curl -fsSLO https://raw.githubusercontent.com/STMicroelectronics/cmsis_device_f4/master/Include/$f; done
# test.c starts with: #define STM32F407xx  /  #include "stm32f4xx.h"
clang --target=thumbv7em-none-eabi -mcpu=cortex-m4 -ffreestanding -O2 -Wall -Wextra -I. -c test.c
```

**Linux kernel code** (used for Embedded Linux lessons): install headers once per container, then
build snippets as out-of-tree modules:

```bash
apt-get update && apt-get install -y --no-install-recommends linux-headers-6.17.0-42-generic
mkdir -p /tmp/kmod && cd /tmp/kmod && echo 'obj-m += mydrv.o' > Makefile
make -C /usr/src/linux-headers-6.17.0-42-generic M=$PWD W=1 modules
```

APIs that changed recently, so check them against the headers: `timer_container_of()`
(was `from_timer`), `timer_delete[_sync]()` (was `del_timer[_sync]`), `hrtimer_setup()`,
single-argument I²C `probe()`, `void` platform `remove()`, `devm_clk_get_enabled()`.

**Host-testable C** (algorithms, helpers): write a small program with `assert`s, then
`gcc -Wall -Wextra`. The I²C bus-recovery lesson was fixed this way: a simulation showed the
first version failed.

**Tip:** generating lesson files from Python inside a bash heredoc broke once on backticks. Write
generator scripts to a file first, then run them.

## 7. Standing instructions from the owner

- The repository is **public**: never commit credentials, secrets, keys, `.env*` files or
  production data. `npm run check:secrets` before every commit.
- Minimal interruptions: ask only for real permission, security, billing or irreversible
  production decisions. Otherwise decide, document in `docs/DECISIONS.md`, and continue.
- "Review, test and merge your own changes when safe": merge own PRs once CI is green.
- No fake functionality, placeholder content presented as complete, or fabricated sources. All
  implemented features must be tested.
- AI calls only through `src/lib/ai/client.ts`; tests use `AI_MOCK=1`.
- Keep `docs/PROGRESS.md` updated after each work session.

## 8. Reminders for the owner

- Run the install command (§1) on the VPS to publish tracks 2–3 content to the live site. Nothing
  else is required; the app keeps working without an Anthropic API key (AI features show an
  "AI off" mode).
- Recommended but optional, as listed in `docs/PROGRESS.md`: a nightly backup cron and off-server
  copies of the backups.
