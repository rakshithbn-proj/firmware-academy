# Handoff — state of the work and how to continue

Last updated: 2026-12-21, end of the audit follow-up session (Phases 1–4 done; PW-23 in progress; owner actions in §9). Read this first in a new session, together with `CLAUDE.md`,
`docs/PROGRESS.md` (history) and `docs/CURRICULUM.md` (generated coverage matrix).

## 1. Where things stand

**Audit (2026-12-21).** Read `docs/project-status-report.md` and `docs/pending-work-register.md` first.
The live site was found to run a build from PR #5 or earlier (25 lessons); the owner must re-run the
installer (PW-01). The owner asked to review the audit before the next major phase starts.

**Next task: finish PW-23** (CodeMirror editor; see §2 "Resume here"), **then PW-24** (Phase 5: g++ in the runner and five C++ exercises; the runner image changes, so
the owner's re-install, PW-01, is what deploys it). PW-22 is PARTIAL: multi-file source lessons and content search remain
(register). Phase 4's AI features (PW-18, PW-20, PW-21) are built and tested
with `AI_MOCK=1` only; they are verified against the real API once the owner runs the live smoke test
(PW-07). Phases 2 and 3 are complete. Done: Phase 1 code tasks (PR #15), PW-08 (the seven missing
lessons, PR #20), PW-10 (references in every lesson, PR #21, enforced by
`tests/unit/lesson-references.test.ts`) and PW-09 (the 14 shallow lessons expanded, guarded by
`tests/unit/lesson-depth.test.ts`) and PW-13 (offline quiz attempts, completion and notes, replayed
exactly once to `/api/sync`; ADR-033) PW-12 (the `/search` page over the local BM25 index) and PW-14 (the daily "Today" list within a
time budget; ADR-034) and PW-37 (study profile in Settings; ADR-035) and PW-15 (page sweep at three widths with axe;
ADR-036) PW-11 (six automotive/avionics drills, linked from their lessons) and PW-19 (licence attribution at
the pinned SHA; ADR-037) and PW-18 (tutor threads grounded in a pinned excerpt, citations linked only
inside it; ADR-038, mock-verified) and PW-20 (the `/debug` assistant: deterministic crash decode plus
optional AI analysis; ADR-039) and PW-21 (AI feedback on drill attempts as suggested scores, AI review
of exercise runs; ADR-040) and PW-22 in part (saved repositories with a file index and README excerpt;
ADR-041) (PW-23, the CodeMirror 6 editor, is built but not merged; ADR-042). The owner must re-run the installer for these to reach the live
site (§9, PW-01).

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

**Curriculum: 136 / 136 lessons complete** ("complete" = hand-written lesson + hand-written check).

| # | Track (slug) | Complete | State |
|---|---|---|---|
| 1 | Advanced Embedded C/C++ (`embedded-c`) | 24 / 24 | Complete |
| 2 | ARM and SoC Architecture (`arm-soc`) | 25 / 25 | Complete |
| 3 | Embedded Linux and Device Drivers (`embedded-linux`) | 28 / 28 | Complete |
| 4 | GPU and Semiconductor Firmware (`gpu-semiconductor`) | 13 / 13 | Complete |
| 5 | Debugging and Performance Engineering (`debug-perf`) | 6 / 6 | Complete |
| 6 | Real-Time, Safety and System Architecture (`realtime-safety-architecture`) | 6 / 6 | Complete |
| 7 | Engineering Mathematics and Systems Coding (`eng-math`) | 3 / 3 | Complete |
| 8 | Automotive System Design (`automotive`) | 14 / 14 | Complete (PR #10) |
| 9 | Avionics System Design (`avionics`) | 10 / 10 | Complete (PR #11; WCET moved to track 6) |
| 10 | Senior Engineering Interview Preparation (`interview-prep`) | 7 / 7 | Complete (PR #12) |

Never describe a partial track as complete (owner's curriculum rule). The seven outlines the audit
added (GIC, UEFI/ACPI, RCU, co-debugging/trace, boot failures, GPU subsystem architecture, systems
data structures) were written in Phase 3 (PW-08), so every track is complete again. A complete lesson
was flagged shallow by the audit until PW-09; new lessons should match that depth (worked example,
"Debug this", interview answer).

**Interview readiness and planning.** `/interview` (43 drills, mock loops, readiness per role) and `/plan`
(90-day plan). Read `docs/interview-readiness-framework.md` and `docs/90-day-learning-roadmap.md`
before changing either, and ADR-022 to ADR-028 for the reasons behind them. The concept coverage
matrix (`docs/curriculum-coverage-matrix.md`) is generated from `src/lib/learning/concept-map.ts`.
When you write a lesson that closes a concept, add its slug to that concept's `lessons`, remove the
`todo`, and run `npm run coverage`.

## 2. Work in flight

### Resume here (2026-12-21)

1. **PR #29** (PW-20 debugging assistant, PW-21 AI feedback, PW-22 partial, two CodeQL fixes).
   Check its state first. If it is still open, wait for `verify`, `docker`, `CodeQL` and `analyze`
   to pass on its head, then squash-merge it. The last head is `a95e7c2`, which fixes the CodeQL
   README-excerpt alerts (tags stripped to a fixed point).
   If CodeQL still flags something, read the annotations with
   `gh api repos/rakshithbn-proj/firmware-academy/check-runs/<id>/annotations`. The code-scanning
   API returns 403.
2. **PW-23 (code editor), not merged.** The work sits in a single commit whose subject starts with
   `wip(exercises): CodeMirror editor`, on top of `main`, on branch `claude/confident-mayer-axclox`.
   Cherry-pick it onto the new session's branch:
   `git fetch origin claude/confident-mayer-axclox && git log FETCH_HEAD`.
   - **Files:** `src/components/code-editor.tsx` (new), `src/app/(app)/exercises/[slug]/workspace.tsx`,
     `tests/e2e/platform.spec.ts`, `package.json`/`package-lock.json` (the @codemirror/* and
     @lezer/highlight packages), and ADR-042.
   - **Open problem:** the exercise test in `platform.spec.ts` fails about half the time, but only
     when other spec files run before it.
     - Reproduce with `NO_PROXY=localhost,127.0.0.1 npx playwright test --trace off --project=mobile-chromium tests/e2e/platform.spec.ts`
       and repeat it a few times.
     - Symptom: the test fills `.cm-content` with the solution, but the second "Run" reports
       "Some tests failed — 0/9 … got 0x0". The retry reports "redefinition".
     - Facts so far:
       - The editor visibly holds the solution.
       - At least one POST carried the solution.
       - An isolated spec that only fills and runs always passes.
     - Already tried, all still flaky:
       - a `latest` ref, set in `onChange`, that the run action sends;
       - removing `router.refresh()` after a run;
       - waiting for "Editing…" and for the code-review section;
       - longer timeouts;
       - waiting for the autosave "Saved" and reloading before the run (written into the spec, not
         yet confirmed).
   - **Suspects:** the run sends a stale draft. Either:
     - the server-revalidated page re-renders and the value-sync effect in `code-editor.tsx` pushes
       the old `initialCode` back into CodeMirror; or
     - an autosave from before the fill lands after the run starts.
   - **Next steps:**
     - Log the request body of each run in the test.
     - Make the value-sync effect skip updates while the editor has focus or local edits.
   - **Fallback** if it can't be fixed: drop the `revalidatePath` on exercise runs that PW-21 added,
     and reload the code-review section on demand instead.
   - When the test is stable (run the full suite three times):
     - Mark PW-23 COMPLETE in the register.
     - In the matrix and the scorecard, set Coding labs to 5.5/7 = 79 % and the editor row to COMPLETE.
     - Open the PR.
3. **Then the roadmap continues:** PW-24, PW-25, PW-26, then PW-28 to PW-32. Owner-only tasks are
   PW-01, 03, 05, 06, 07, 35 and 36: don't attempt them.
   PW-22 still needs multi-file source lessons and content search.

### Earlier history

Tracks 1–4 were completed in PRs #6–#9 and tracks 8–10 in PRs #10–#12 (branch
`claude/stoic-sagan-brgz8m`). The audit and interview-readiness round (branch
`claude/keen-goodall-ln3tin`) ran in parallel. It was merged with `main` on 2026-12-21 and opened as
PR #13. Four lessons had been written on both sides; the audit versions were kept (ADR-029). Check the PR
list first: if #13 is still open, finish it before starting new work. Each batch of work gets its
own PR (see §4 for the process and the PR routine below). Audit §8 (`docs/curriculum-audit.md`) and
the PROGRESS backlog list what to do next, in priority order.

**PR routine:** open the PR into `main`, subscribe to its activity, set a safety-net check-in, merge
with squash once CI (`verify` + `docker`) is green (the owner's standing directive authorises merging
Claude's own PRs on green CI), then unsubscribe, delete the check-in and reset the working branch to
`origin/main` (`git fetch origin main && git checkout -B <branch> origin/main && git push --force-with-lease`).

## 3. Lessons still to write (7)

- **ARM (1):** `gic-interrupt-controller`
- **Embedded Linux (2):** `uefi-acpi-platform-firmware`, `rcu-in-depth`
- **Debugging and Performance (2):** `hw-sw-co-debugging` (includes ITM/ETM trace), `boot-failure-debugging`
- **Real-Time, Safety and Architecture (1):** `gpu-subsystem-architecture`
- **Engineering Maths (1):** `systems-data-structures`

Priority for the target roles: the GIC, RCU, UEFI/ACPI and co-debugging/trace first (see audit §8).
The 14 shallow lessons listed in audit §5 also need revising, and MISRA, DO-254 and SOTIF need applied
drills. Planned-lesson tests still use the fixture from ADR-021, which keeps working as these get written.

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
5. **Link, don't repeat** (ADR-030). Refer to other lessons as `[Exact Title](/lessons/<slug>#<section>)`;
   `tests/unit/lesson-links.test.ts` checks the title and the section. If another lesson already owns a
   topic, summarise it in a sentence or two and link. Don't write a check question that another lesson's
   check already asks. `systems-data-structures` in particular must link to `lock-free-programming` for
   the SPSC ring.
6. Update the counts in `README.md` ("N lessons are complete … The other M are") and in
   `docs/PROGRESS.md` (coverage table + a dated log entry).
7. `npm run check:secrets`, `npm run verify`, `npm run test:e2e`. For lessons with wide tables or
   diagrams, check rendering at 375 px (§5).
8. Commit with an area prefix, e.g. `content(embedded-linux): …`, ending with the attribution
   lines the session specifies.
9. Run `npm run db:seed` if you want the local dev database to show the new content.

**Accuracy rules.** No fabricated citations, part numbers or API names. Verify claims by
compiling and running examples wherever possible (§6). When unsure of a detail, write it more
generally rather than guess. Reviewing every number in a lesson (arithmetic in examples, register
values, timing figures) caught real errors during tracks 1–3.

**Tests that need a planned lesson** take one from `plannedLessonSlugs()` in
`tests/support/planned.ts`. The E2E global setup and the seed
integration test seed two hand-written lessons (`PLANNED_FIXTURE_SLUGS`) as outlines, without their
check, in the test database only (ADR-021). Don't pick those two slugs for tests that read lesson
content.

## 5. Local preview and rendering check

```bash
bash scripts/dev-setup.sh                 # starts Postgres, migrates, seeds, writes .env.local
npm run build && npm run db:seed
set -a && . ./.env.local && set +a && npx next start -p 3400
# stop it with: pkill -f next-server   ("next start" spawns a process named next-server; `ss` isn't installed)
```

Log in with `E2E_PASSWORD` from `.env.local`. With Playwright (pre-installed), use the `Pixel 7`
device and set `NO_PROXY="localhost,127.0.0.1,$NO_PROXY"`; check that
`document.documentElement.scrollWidth - innerWidth` is 0 on each new lesson (code blocks and
tables scroll inside themselves). After a rebuild, stop the old `next-server` by its PID first, or
it keeps serving deleted CSS.

**Wait for the rendered lesson before measuring.** Lesson pages stream behind a loading skeleton; a
check that measures right after `page.goto()` measures the skeleton and always passes. Wait for
`getByTestId('start-lesson-check')` to be visible and for `networkidle`, then also flag any element in
`main` whose right edge passes `innerWidth` outside `pre`, `table` and `.overflow-x-auto`.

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

**CUDA code** (ADR-025): compile device code with clang for `sm_80` and assemble with NVIDIA `ptxas`
(`-v` gives register and shared-memory use). Nothing can run without a GPU, so say so in the lesson.

**Conceptual tracks (GPU, Automotive, Avionics):** most code is host-testable C. Write each lesson's code
between `/* ---- lesson code ---- */` and `/* ---- end lesson code ---- */` markers in a scratch file
with a `main()` of assertions and simulated hardware (fault injection where it matters), then paste the
marked regions into the lesson with a small Python script, so lesson and tested code cannot diverge.
Cross-check protocol output with independent tools where one exists (tshark for SOME/IP, cantools for
CAN signal layouts, RFC test vectors for crypto). Tools installed with apt during the session, not in
the setup script: `rt-tests`, `tshark`, `cppcheck` (MISRA add-on runs via `cppcheck --dump` then
`python3 /usr/lib/x86_64-linux-gnu/cppcheck/addons/misra.py file.c.dump`), `frama-c-base` (Eva);
`pip install cantools`.

**Host-testable C** (algorithms, helpers): write a small program with `assert`s, then
`gcc -Wall -Wextra`. The I²C bus-recovery lesson was fixed this way: a simulation showed the
first version failed.

**Lesson code matches compiled code.** Keep each lesson's examples in scratch `.c` files, compile those,
and copy excerpts into the lesson. A short script that extracts every ```` ```c ```` block from the
lesson and reports lines not found (after `strip()`) in the compiled sources catches drift; only
`/* ... */` placeholder lines should be skipped.

**Other real tools used for Embedded Linux:** the kernel headers ship `scripts/faddr2line` and
`scripts/decode_stacktrace.sh` (faddr2line on a deliberately buggy module gave the oops lesson its real
offsets). The sandbox VM exposes tracefs events (mount with `mount -t tracefs nodev /sys/kernel/tracing`)
but not the function or graph tracers or dynamic debug; `apt-get install rt-tests` gives cyclictest.
Kernel source for checking behaviour: `https://raw.githubusercontent.com/torvalds/linux/v6.17/<path>`.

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

- Run the install command (§1) on the VPS to publish merged content to the live site. Nothing
  else is required; the app keeps working without an Anthropic API key (AI features show an
  "AI off" mode).
- Recommended but optional, as listed in `docs/PROGRESS.md`: a nightly backup cron and off-server
  copies of the backups.

## 9. Owner actions — copy-paste commands

Claude cannot do these (VPS, GitHub settings, API key). Each is independent; do them in this order.
All VPS commands are run in the VPS terminal (Hostinger browser terminal is fine). For PW-03 and
PW-06, become root first with `sudo -i` (docker needs it).

### PW-01 — Put production on current `main` (P0, 15 min)

```bash
curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/install.sh | sudo bash
```

From this release on, the deploy checks itself: it prints `running commit verified: <sha>` and rolls
back if the container reports a different commit. Afterwards, from anywhere (phone browser is fine):
open `https://learning.srv922449.hstgr.cloud/api/version` — `sha` must equal the latest commit on `main`.
**You will be signed out once** (sessions are now server-side, ADR-031): sign in again.

### PW-04 — Uptime alert within 5 minutes (10 min)

1. Create a free account at uptimerobot.com (or any monitor you prefer) → **Add New Monitor**.
2. Type **HTTP(s) – Keyword**; URL `https://learning.srv922449.hstgr.cloud/api/health`;
   keyword `"status":"ok"` (alert when *not* present); interval **5 minutes**; alert contact: your
   email and/or the UptimeRobot phone app.
3. Optional, error notifications on your phone: install the **ntfy** app, subscribe to a topic with a
   long random name, then on the VPS (replace the topic) and redeploy:

```bash
echo 'ERROR_WEBHOOK_URL=https://ntfy.sh/fa-REPLACE-WITH-RANDOM-NAME' | sudo tee -a /opt/firmware-academy/deploy/app.env
curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/install.sh | sudo bash
```

The GitHub workflow `Uptime` already checks twice an hour as a backup and warns about drift.

### PW-03 — Nightly backups, off-server copy, one restore drill (30 min)

Nightly dump at 03:15, 14 days kept (installs into root's crontab without opening an editor):

```bash
( sudo crontab -l 2>/dev/null | grep -v 'backups/fa-' ; echo "15 3 * * * umask 077; cd /opt/firmware-academy/deploy && mkdir -p backups && docker compose -f docker-compose.prod.yml --env-file app.env exec -T db sh -c 'pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Fc' > backups/fa-\$(date +\%F).dump && find backups -name 'fa-*.dump' -mtime +14 -delete" ) | sudo crontab -
sudo crontab -l    # check the line is there
```

Off-server copy: pick any storage you already have. With rclone (example: Google Drive; run
`sudo rclone config` once and create a remote called `offsite`):

```bash
sudo apt-get install -y rclone && sudo rclone config
( sudo crontab -l; echo "45 3 * * * rclone copy /opt/firmware-academy/deploy/backups offsite:firmware-academy-backups --max-age 48h" ) | sudo crontab -
```

Restore drill into a scratch database (does not touch the live one). Make one dump now, restore it,
compare row counts — the two numbers on each line must match:

```bash
cd /opt/firmware-academy/deploy && C="docker compose -f docker-compose.prod.yml --env-file app.env"
umask 077; $C exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > backups/drill.dump
$C exec -T db sh -c 'createdb -U "$POSTGRES_USER" restore_test && pg_restore -U "$POSTGRES_USER" -d restore_test --no-owner' < backups/drill.dump
for t in lesson lesson_progress quiz_attempt flashcard note; do
  echo "$t $($C exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Atc 'select count(*) from $t'") $($C exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d restore_test -Atc 'select count(*) from $t'")"
done
$C exec -T db sh -c 'dropdb -U "$POSTGRES_USER" restore_test'
```

### PW-05 — Protect the repository (10 min, GitHub website)

- **Settings → Rules → Rulesets → New branch ruleset**: target `main`; enable *Restrict deletions*,
  *Block force pushes*, *Require a pull request before merging* (required approvals **0**, so Claude
  can still merge its own PRs on green CI), *Require status checks to pass*: add `verify` and `docker`.
- **Settings → Code security**: enable *Dependabot alerts*, *Dependabot security updates*,
  *Secret scanning* and *Push protection*. Code scanning results from the new `CodeQL` workflow appear
  under **Security → Code scanning** (enable it there if GitHub asks).
- `.github/dependabot.yml` already asks for grouped monthly update PRs.

### PW-06 — Server health snapshot (5 min)

Paste the output into the next session (it contains no secrets):

```bash
free -h; df -h /; cd /opt/firmware-academy/deploy && docker compose -f docker-compose.prod.yml --env-file app.env ps; docker stats --no-stream
```

### PW-07 — Live AI smoke test (10 min, < $2)

Runs in a Claude Code cloud session, not on the VPS. In the `firmware-academy` environment's settings,
add a **network secret** for host `api.anthropic.com` with your API key (or let Claude ask for it
with the credential form), then tell Claude: *"run the live AI smoke test"*. Claude runs:

```bash
AI_MOCK=0 ANTHROPIC_API_KEY=placeholder-proxy-injects AI_MONTHLY_BUDGET_USD=3 npm run ai:smoke -- --yes-spend-money
```

It calls each of the six AI features once, prints PASS/FAIL and the recorded cost per call.

### PW-35 — Delete stale branches (2 min)

All are merged or superseded (audit TD-14); `claude/wonderful-thompson-v7n859` held only the audit
docs, now on `main`. On GitHub: **Branches** → delete each, or from any clone:

```bash
git push origin --delete claude/jolly-bohr-27rao6 claude/eloquent-ptolemy-omk9cb claude/stoic-sagan-brgz8m claude/keen-goodall-ln3tin claude/wonderful-thompson-v7n859
```

### PW-36 — CD workflow

`.github/workflows/deploy.yml` only runs when triggered by hand and needs an SSH key in GitHub
secrets, which you declined. Recommendation: leave it dormant (it does nothing without the secrets)
and keep deploying with the installer. If you would rather delete it, say so and Claude will remove it.
