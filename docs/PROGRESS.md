# Progress Report

Status legend: ✅ done · 🚧 in progress · ⏳ pending · ⛔ blocked (needs owner)

| Phase | Status | Notes |
|---|---|---|
| 0 — Foundation | ✅ | CLAUDE.md, architecture, plan, ADRs, tooling, CI workflow, `dev-setup.sh`. |
| 1 — Data layer | ✅ | 12-table Drizzle schema, migrations `0000_init`, `0001_quiz_source`; 5 tracks / 11 modules / 31 lessons (6 hand-written). |
| 2 — Authentication | ✅ | scrypt password, HS256 JWT cookie, `proxy.ts` + DAL, per-IP rate limit, logout clears offline cache. |
| 3 — Learning experience | ✅ | Dashboard, tracks, lesson reader, progress, XP, streaks, 7-day chart, dark mode. |
| 4 — AI features | ✅ | Lesson generation, quizzes, flashcards (structured outputs), streaming tutor, usage + monthly budget, mock mode. |
| 5 — Practice | ✅ | SM-2 scheduler, review session, manual + AI cards, due badge. |
| 6 — PWA | ✅ | Manifest, icons (incl. maskable), service worker, offline page. |
| 7 — Production packaging | ✅ | Dockerfile (verified build + run), compose with Traefik labels, runbook, backups. **Not deployed.** |
| Publish to GitHub | ✅ | PR #1 merged to `main` with green CI. |
| 8 — Learning engine | ✅ | Hand-written lesson checks (MCQ + explanations) for every written lesson; pass ≥ 80 % completes the lesson; per-question answer review; missed questions → flashcards; quiz resumes after reload; best scores on lesson + track pages; 2 new hand-written lessons. PR #2 merged. |
| 9A — Seven tracks + coverage | ✅ | 7 tracks / 37 modules / 104 lessons; content in `content/lessons/*.md`; generated coverage matrix checked in CI; `/coverage` page. |
| 9B — AI off mode | ✅ | `live / mock / off`; offline tutor (BM25 over lesson sections); every non-AI feature works without a key; separate AI-off E2E server. |
| 9C — Library + resume | ✅ | Notes, bookmarks, history, exact resume (scroll position), revision queue, weak topics. |
| 9D — System Design Studio | ✅ | 5/15/45/60-minute sessions, 7 hand-written scenarios, timer + autosave, key points, self-assessment rubric, AI review. |
| 9E — Coding exercises | ✅ | 11 C exercises; isolated runner container (ADR-014) with CI smoke test; hints, solutions, drafts, XP. |
| 9F — Offline downloads | ✅ | Download a track (pages + assets) to the Cache API; offline page lists downloads; cleared on sign-out. |
| 9G — GitHub explorer | ✅ | Repos pinned to a commit, line selection, manual or AI source-grounded lessons with verified citations and permalinks. |
| 9H — Content | ✅ | 25 complete lessons (19 new), 5-question checks for each new lesson, 3 new exercises. |
| 9I — Deploy tooling | ✅ | `deploy.sh` (preflight, backup, health gate, rollback), deploy rehearsal in CI, manual deploy workflow, runbook. **Not deployed: VPS not reachable from the build environment.** |
| 10 — Curriculum audit and interview readiness | ✅ | Independent audit (3.8 → 6.2 / 10), gap analysis, role matrix; 3 new tracks; 29 lessons; 5 exercises; 37 interview drills with follow-ups and mock loops; readiness scoring per role; quiz shuffling and confidence; 6 Studio scenarios; 90-day plan; concept coverage matrix. Not merged: branch `claude/keen-goodall-ln3tin`. |

## Test status (local, 2026-12-20)

| Suite | Result |
|---|---|
| Secret scan (tracked files) | ✅ pass (381 files) |
| Coverage matrices (lessons + concepts) up to date | ✅ |
| ESLint / TypeScript / shellcheck | ✅ clean |
| Unit + integration (Vitest, Postgres 16) | ✅ 196 tests in 25 files (`npm run verify`) |
| E2E (Playwright: 29 Pixel 7 + 6 AI-off) | ✅ 35 tests |
| `next build` + `build:migrate` | ✅ |
| Runner sandbox smoke test (production flags) | ✅ fork refused, no network, 200 MB malloc refused, loop timed out, root FS read-only |
| Deploy rehearsal (real Traefik v3.6, local) | ✅ first deploy, update + backup, broken release rolled back, backup restored, TLS routing + security headers via Traefik |
| CI deploy rehearsal step, run locally | ✅ |

## Curriculum coverage (from `docs/CURRICULUM.md`)

| Track | Complete lessons | Status |
|---|---|---|
| Advanced Embedded C/C++ | 24 / 24 | **Complete** |
| ARM and SoC Architecture | 24 / 25 | Partial (GIC planned) |
| Embedded Linux and Device Drivers | 26 / 28 | Partial (UEFI/ACPI, RCU planned) |
| GPU and Semiconductor Firmware | 13 / 13 | **Complete** |
| Debugging and Performance Engineering | 4 / 6 | Partial |
| Real-Time, Safety and System Architecture | 5 / 6 | Partial |
| Engineering Mathematics and Systems Coding | 2 / 3 | Partial |
| Automotive System Design | 3 / 14 | Partial |
| Avionics System Design | 5 / 10 | Partial |
| Senior Engineering Interview Preparation | 3 / 7 | Partial |
| **Total** | **109 / 136** (27 planned outlines) | |

Concept coverage (`docs/curriculum-coverage-matrix.md`): 83 interview concepts, 60 covered, 15 partial,
8 gaps. Practice: 16 coding exercises, 37 interview drills, 13 Design Studio scenarios. Planned lessons
show their outline and say so; with an API key they can be generated on demand (labelled AI-written,
not counted).

## Production

**Live at https://learning.srv922449.hstgr.cloud** (installed by the owner with `deploy/install.sh`
on 2026-12-20). Verified from outside:

- `/api/health` → `{"status":"ok"}`.
- Let's Encrypt certificate for the host, valid until 2027-03-20 and renewed by Traefik.
- HSTS, CSP and frame-deny headers are present.
- Every page redirects to `/login`; `/api/chat` and `/api/reading` return 401 when logged out.
- `robots.txt` disallows all crawlers.
- The PWA manifest and service worker are served.

The installer's first public check warned because it ran before the certificate was issued; the
check now waits up to 2 minutes.

## Owner actions needed

1. **Anthropic API key** (optional). If you skipped it during install, add `ANTHROPIC_API_KEY=` to
   `/opt/firmware-academy/deploy/app.env` and paste the install command again. Also set a spend limit
   in the Anthropic Console.
2. **Off-server backup copies.** Install the nightly backup cron from `deploy/README.md`, then choose
   where the dumps are copied (same-disk backups only protect against bad deploys, not disk loss).
3. **Updates:** paste the install command again whenever `main` changes.

## Log

### 2026-12-19
- Inspected repository: empty (no commits, no branches).
- Wrote CLAUDE.md, ARCHITECTURE.md, IMPLEMENTATION_PLAN.md, DECISIONS.md.
- Scaffolded Next.js 16.5 / React 19.3 / Tailwind 4.3; read the bundled Next 16 docs (proxy.ts replaces
  middleware; cacheComponents deliberately disabled — ADR-003).
- Implemented phases 1–7; all suites green.
- Fixes found by testing: zod-4 optional boolean env parsing; `|` inside a GFM table code span;
  E2E selector colliding with Next's route announcer; lint ignoring generated bundle.
- Docker Hub/ECR were rate-limited from the sandbox; verified the image via `mirror.gcr.io` using the
  `NODE_IMAGE` build arg (production default stays `node:22-alpine`).
- Push to GitHub blocked (403, app not installed) — see Owner actions.
- GitHub App installed; pushed and opened PR #1. CI caught a flaky flashcard test (DB `now()` has
  microseconds, JS Dates milliseconds); fixed by stamping `dueAt` from the app clock + regression test.
- Created the personal cloud environment `firmware-academy` whose setup script runs
  `scripts/dev-setup.sh` at container build (verified from a clean DB/role/.env state). Unproven until
  the first fresh session starts on it.
- PR #1 merged (CI green). Branch restarted from `main` for phase 8.
- Phase 8 (learning engine): `quiz.source`/`seed_hash` migration; 36 hand-written MCQs with
  explanations across 6 lessons; new lessons *Fixed-Width Integers and Integer Promotion* and
  *Pointers, Alignment and Memory Layout* (module "C for the Metal" is now fully hand-written);
  pass-to-complete; answer review; missed → review deck; localStorage quiz resume (cleared on
  sign-out); quiz best scores on lesson and track pages. ADR-010, ADR-011.
- Found while building: a heredoc double-escaped backticks in new lesson text — caught before
  commit and guarded by a unit test; one E2E heading selector needed `exact`.

### 2026-12-20 — Phase 9 (final directive)
- Restructured into seven tracks with markdown content files and a generated coverage matrix
  (ADR-012); `/coverage` page.
- AI off mode with offline tutor and disabled-with-reason AI controls; second E2E server runs AI off
  (ADR-013).
- Notes, bookmarks, history, exact resume, revision queue, weak topics; desktop sidebar (ADR-015).
- System Design Studio: 7 scenarios × 4 durations, autosave, timer, key points, rubric, AI review.
- Coding exercises with a hardened runner container (ADR-014). Found by testing: Docker tmpfs is
  `noexec` by default, so compiled programs could not run; fixed with `exec` on `/work` and covered
  by a smoke test in CI.
- Offline downloads (ADR-017). Found by testing: the offline page's own JS was not cached, and the
  downloads list did not refresh after a download.
- GitHub explorer with commit pinning and verified citations (ADR-016). Found by testing against
  real GitHub: a rejected token returned 401; the client now retries anonymously.
- 19 new hand-written lessons with checks; 3 new exercises.
- Empty env vars treated as unset (ADR-018).
- `deploy.sh` + CI rehearsal + manual deploy workflow (ADR-019). Found by rehearsing: compose
  rejected `pids_limit` next to `deploy.resources`; in prebuilt-image mode, the rollback target was the
  broken image (it now uses the images of the running containers); shellcheck caught a `pipefail`
  race that could skip the pre-deploy backup; backups were world-readable (now 0600).
- `deploy/install.sh`: one-command install/update for the owner (asks for the app password, generates
  the other secrets on the server, runs `deploy.sh`). Rehearsed piped into bash, with a real terminal
  (password not echoed, short password rejected), as an update (secrets kept, backup taken), and with a
  browser login through Traefik over HTTPS.
- Deployed: the owner ran the installer on the VPS; the site is live and verified (see Production).

### 2026-12-20 — Lessons: Advanced Embedded C/C++ completed (15 new lessons)
- Track 1 is now **complete (20 / 20)**. New hand-written lessons, each with a 5-question check:
  - Toolchain and Build: The Cross-Compilation Pipeline, Linker Scripts and the Memory Map, Startup
    Code and the Reset Handler.
  - C++ for Firmware: C++ Without the Heap or Exceptions, Type-Safe Register Access in C++. The C++
    examples were compiled with g++ -std=c++20/23: the valid code compiles and runs, and the three
    misuse examples are rejected at compile time as the lesson claims.
  - RTOS Basics: Tasks and Preemptive Scheduling; Queues, Semaphores and Mutexes; Priority Inversion
    and Deadlock.
  - Firmware Design: Finite State Machines, Event-Driven Architecture.
  - Debugging: SWD, JTAG and GDB; HardFault Analysis.
  - Shipping Firmware: Bootloaders and OTA Updates, Low-Power Design, Testing Firmware on the Host.
- Coverage: 40 / 104 complete.
- Found while checking on a 375 px screen: wide tables broke words mid-way ("Com pile") because cells
  inherited `overflow-wrap: anywhere`. Cells now wrap at spaces and the table scrolls sideways.

### 2026-12-20 — Lessons: ARM and SoC Architecture completed (17 new lessons)
- Track 2 is now **complete (21 / 21)**. New hand-written lessons, each with a 5-question check:
  - Architecture: ARM Cortex-M Overview, Memory Map and Bus Matrix, Clocks and PLLs.
  - Interrupts: Interrupt Latency.
  - Digital I/O and Timers: GPIO, Timers and PWM, Watchdogs.
  - Serial Protocols: SPI, I²C, CAN Basics.
  - Analog and DMA: ADC, DMA.
  - Application Cores: The A, R and M Profiles; MMU and Virtual Memory.
  - SoC Integration: SoC Boot Flow, AMBA Interconnect, SoC Power, Clocks and Resets.
- Register-level STM32F4 examples (clock tree, GPIO, latency measurement, PWM and input capture,
  watchdog and reset cause, SPI, DMA) compile for Cortex-M4 with clang against the CMSIS core and ST
  device headers. The debounce filter, PSC/ARR calculator, ADC conversion and oversampling, and the
  AArch64 address split were run on the host with checks.
- Found while testing: the first I²C bus-recovery routine (stop clocking as soon as SDA goes high) failed
  a simulation of a target stuck mid-byte, because the target can pull SDA low again for its next 0 bit
  before the STOP. The lesson now uses the specification's fixed nine clocks and explains why.
- Coverage: 57 / 104 complete.

### 2026-12-20 — Lessons: Embedded Linux batch 1 (8 new lessons)
- Embedded Linux and Device Drivers is now 14 / 22. New hand-written lessons with 5-question checks:
  Embedded Linux Boot Flow, Yocto and Buildroot, Kernel Coding Rules, ioctl/mmap/poll, The Linux Device
  Model, devm Managed Resources, Kernel Timers and Workqueues, I²C and SPI Client Drivers.
- Every kernel example was built as an out-of-tree module with `W=1` against Ubuntu's 6.17 kernel headers
  (current APIs: `timer_container_of`, `timer_delete`, `hrtimer_setup`, `timer_shutdown_sync`,
  single-argument I²C `probe`, `void` platform `remove`). The user-space ioctl/mmap/poll client and the
  custom init compile on the host. Modules were compile-checked only: the sandbox kernel cannot load them.
- Coverage: 65 / 104 complete. See `docs/HANDOFF.md` for the state of the work and how to continue.

### 2026-12-20 — Lessons: Embedded Linux completed (batch 2, 8 new lessons)
- Embedded Linux and Device Drivers is now **complete (22 / 22)**. New hand-written lessons with
  5-question checks: GPIO, Pinctrl and Regmap; Industrial I/O and Input Subsystems; The DMA API and
  Coherent Memory; Memory Management for Driver Writers; PCIe Driver Basics; Kernel Debugging (printk,
  dynamic debug, ftrace, function_graph, trace-cmd); Oops and Panic Analysis; Real-Time Linux
  (PREEMPT_RT and latency).
- Every kernel example builds as an out-of-tree module with `W=1` against Ubuntu's 6.17 headers
  (compile-only), and a script confirmed that every C line in the lessons appears in the compiled
  sources. Current APIs checked against the headers and v6.17 source: `iio_device_claim_direct()`
  (bool), `iio_push_to_buffers_with_ts()`, `pcim_iomap_region()` (the bitmask variant is deprecated),
  `PCI_IRQ_INTX`, `devm_dma_request_chan()`, `REGCACHE_MAPLE`, automatic freeing of MSI vectors after
  `pcim_enable_device()`, and regcache sync behaviour after `regcache_mark_dirty()`.
- Real output in the lessons: ftrace IRQ events and cyclictest results were captured on the cloud VM
  (labelled as such); the oops lesson's `faddr2line` decoding was run on a module built with a NULL
  dereference, and the oops header format was checked against v6.17 `dumpstack.c`. The real-time
  control loop example was compiled and run on the host.
- Found while checking: the first DMA draft mapped a dmaengine buffer for the peripheral's device; it
  must be mapped for the DMA controller's device (`dmaengine_get_dma_device()`). gdb's
  `list *(func+off)` on an unlinked `.ko` resolved to the wrong section; the lesson recommends
  faddr2line, which got it right.
- Batch 1 (previous session) passed `npm run test:e2e` and the 375 px check. The 375 px check script
  now waits for the rendered lesson instead of measuring the loading skeleton.
- Coverage: 73 / 104 complete.

### 2026-12-20 — Lessons: GPU and Semiconductor Firmware completed (7 new lessons)
- Track 4 is now **complete (9 / 9)**. New hand-written lessons with 5-question checks: Command
  Submission and Scheduling; GPU Memory (VRAM, GPU MMU and page tables); Embedded Microcontrollers in
  GPUs and SoCs; Firmware Loading, Signing and Security; Pre-Silicon Validation; Post-Silicon Bring-Up;
  DFT, Fuses and Production Test.
- Every C example was compiled with `gcc -Wall -Wextra` and run against host tests with assertions:
  ring-buffer space and wrap-around, wrap-safe fence comparison, a 4-level GPU page-table walk with 2 MB
  pages and permission faults, a register mailbox against a simulated firmware (including a hung
  firmware), message validation, anti-rollback with fuse thermometer codes, platform detection for
  pre-silicon builds, DRAM data and address bus tests (every address line stuck low, stuck high or
  shorted is detected), revision-keyed errata, March C- against injected faults, fuse programming with a
  simulated brown-out, and fixed-point two-point ADC calibration. The PCR-extend shell script's result
  matches the same computation in Python. Each lesson's C blocks were checked line by line against the
  tested sources.
- Coverage: 80 / 104 complete.

### 2026-12-20 — Curriculum audit and interview readiness (phase 10)
- **Audit first.** `docs/curriculum-audit.md` (inventory, assessment mechanisms, structural problems,
  baseline 3.8 / 10), `docs/curriculum-gap-analysis.md` (areas A–H, top 20 gaps by priority) and
  `docs/role-skill-matrix.md` (20 skill groups against 8 target roles from real postings).
- **Curriculum.** Ten tracks (ADR-021). 29 new hand-written lessons with checks, covering:
  - the memory model and atomics, lock-free programming, UB/aliasing/lifetime, the C++ object model
  - microarchitecture, coherence and barriers, cache-aware programming
  - Linux processes and scheduler, virtual memory, IOMMU/SMMU, power management
  - GPU SIMT and occupancy, memory hierarchy, performance analysis, sync and recovery
  - debugging method, memory corruption, concurrency bugs, profiling
  - schedulability analysis, WCET, safety analysis, architecture method, a worked autoland architecture
  - fixed and floating point, performance maths
  - redundancy and voting, ARP4754B/ARP4761A, senior behavioural interviews
- **Exercises.** 5 new exercises: free-running SPSC ring indices, response-time analysis
  with priority-ceiling blocking, Q15 maths, a GPU occupancy calculator and DMA descriptor reclaim (16 in total). Every reference solution passes and every starter fails
  in CI.
- **Interview readiness engine** (`/interview`, ADR-022):
  - 37 drills in 12 categories and 5 levels, with rubrics, critical items, randomised follow-ups
    and model answers
  - timed, untimed and study modes; mock loops of four drills
  - readiness per role with recency decay, down-weighting of repeats, level caps and a calibration
    penalty from confidence ratings
  - drill C code was checked with ASan/UBSan, and the bitmap allocator against a reference model
    over 20,000 random trials; response-time and occupancy figures were recomputed independently
- **Lesson checks** shuffle question and choice order on every attempt, and need a confidence rating
  before checking (ADR-023).
- **Studio.** 6 new scenarios (13 in total): emergency autoland, FMS, EV BMS, ADAS perception ECU,
  GPU firmware scheduler, robot autonomy compute (ADR-025).
- **90-day plan** (`/plan`, ADR-027). Diagnostic week, role-weighted depth blocks frozen at week 5,
  simulation weeks, and a daily routine. Documented in `docs/90-day-learning-roadmap.md`.
- **Concept coverage matrix** (ADR-026), generated and checked in CI. A unit test rejects a note
  that calls a lesson "planned" when no outline exists: this caught two invented slugs in the map.
- **GPU code is compiled, not run** (no GPU here): clang for `sm_80` plus NVIDIA `ptxas` (ADR-024).
- **Migrations.** `0004_interview_readiness` (drill attempts, simulations, quiz confidence) and
  `0005_study_plan`.
- **Found while building.** Several problems were caught and fixed:
  - integration tests leaked rows until the reset truncated the new tables
  - the roadmap's first role orders were wrong for the safety-critical role (tied weights); the doc
    now shows orders produced by running `orderDepth`
  - an occupancy explanation was imprecise about the shared-memory reservation
  - an earlier ADR draft claimed duplicate lessons were cross-linked, and that the ARP lesson had
    moved track; neither was true, and both were corrected before commit
- **Remaining gaps** (honest list in audit §8): the 14 shallow baseline lessons are not revised yet;
  the GIC, RCU, ACPI/UEFI, DO-254, SOTIF, MISRA/static analysis and trace are missing; there are no
  QEMU kernel labs and no GPU execution; scores are self-assessed; staff-level drills are thin.

## Next up (backlog)

- Revise the 14 shallow lessons listed in `docs/curriculum-audit.md` §5.
- Write the GIC, RCU, UEFI/ACPI, hardware/software co-debugging (trace), boot-failure, MISRA/static
  analysis, DO-254 and SOTIF lessons (outlines exist).
- A QEMU-based kernel-module lab in the runner (the biggest practical-experience gap).
- More staff-level drills, and C++ drills.
- AI review of drill answers as an optional second opinion on self-scores (AI-on only, budgeted).
- Remaining planned lessons in Automotive, Avionics and Interview Preparation.
- Diagrams in lessons. Web push reminders (VAPID keys need an owner decision). GHCR images (owner
  decision). Progress export/import.
