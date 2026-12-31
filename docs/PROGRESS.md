# Progress Report

Status legend: ✅ done · 🚧 in progress · ⏳ pending · ⛔ blocked (needs owner)

> **Read with the 2026-12-21 audit.** The ✅ marks below record what each phase delivered at the time. The
> audit (`docs/feature-completion-matrix.md`) rates several of those features PARTIAL against the full
> requirements (e.g. 9B tutor and 9G explorer were only mock-verified, 9E has no C++, 9F has no offline
> sync). The audit reports and `docs/pending-work-register.md` are the reference for what remains.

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
| 9A — Seven tracks + coverage | ✅ | 7 tracks / 37 modules / 104 lessons at the time (now 10 tracks / 51 modules / 136 lessons after Phase 10 and the audit); content in `content/lessons/*.md`; generated coverage matrix checked in CI; `/coverage` page. |
| 9B — AI off mode | ✅ | `live / mock / off`; offline tutor (BM25 over lesson sections); every non-AI feature works without a key; separate AI-off E2E server. |
| 9C — Library + resume | ✅ | Notes, bookmarks, history, exact resume (scroll position), revision queue, weak topics. |
| 9D — System Design Studio | ✅ | 5/15/45/60-minute sessions, 7 hand-written scenarios, timer + autosave, key points, self-assessment rubric, AI review. |
| 9E — Coding exercises | ✅ | 11 C exercises; isolated runner container (ADR-014) with CI smoke test; hints, solutions, drafts, XP. |
| 9F — Offline downloads | ✅ | Download a track (pages + assets) to the Cache API; offline page lists downloads; cleared on sign-out. |
| 9G — GitHub explorer | ✅ | Repos pinned to a commit, line selection, manual or AI source-grounded lessons with verified citations and permalinks. |
| 9H — Content | ✅ | 25 complete lessons (19 new), 5-question checks for each new lesson, 3 new exercises. |
| 9I — Deploy tooling | ✅ | `deploy.sh` (preflight, backup, health gate, rollback), deploy rehearsal in CI, manual deploy workflow, runbook. The owner later deployed with `deploy/install.sh`; the audit found the live build behind `main` (PW-01). |
| 10 — Curriculum audit and interview readiness | ✅ | Independent audit (3.8 → 6.2 / 10), gap analysis, role matrix; 3 new tracks; 29 lessons; 5 exercises; 37 interview drills with follow-ups and mock loops; readiness scoring per role; quiz shuffling and confidence; 6 Studio scenarios; 90-day plan; concept coverage matrix. Merged with `main` on 2026-12-21; PR #13 from branch `claude/keen-goodall-ln3tin`. |
| 11 — Audit follow-up, Phase 1 (code) | ✅ | PW-02 `/api/version` + deploy SHA check, PW-04 error logging/webhook/backup uptime check, PW-05 CodeQL + Dependabot config, PW-16 server-side revocable sessions + `requireSession()` in every query, PW-17 partial AI usage recorded, PW-33 docs drift, PW-07 smoke script. Owner actions in HANDOFF §9. |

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
| ARM and SoC Architecture | 25 / 25 | **Complete** |
| Embedded Linux and Device Drivers | 28 / 28 | **Complete** |
| GPU and Semiconductor Firmware | 13 / 13 | **Complete** |
| Debugging and Performance Engineering | 6 / 6 | **Complete** |
| Real-Time, Safety and System Architecture | 6 / 6 | **Complete** |
| Engineering Mathematics and Systems Coding | 3 / 3 | **Complete** |
| Automotive System Design | 14 / 14 | **Complete** |
| Avionics System Design | 10 / 10 | **Complete** |
| Senior Engineering Interview Preparation | 7 / 7 | **Complete** |
| **Total** | **136 / 136** | |

Concept coverage (`docs/curriculum-coverage-matrix.md`): 83 interview concepts, 60 covered, 21 partial,
2 gaps. Practice: 43 coding exercises, 67 interview drills, 16 Design Studio scenarios. Planned lessons
show their outline and say so; with an API key they can be generated on demand (labelled AI-written,
not counted).

## Production

> **2026-12-23:** the owner re-ran the installer; `/api/version` reported `b917452` (PR #35). At the audit of 2026-12-21
> the site was still on PR #5 or earlier. The verification below describes the original install.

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

### 2026-12-20 — Lessons: Automotive System Design completed (11 new lessons)
- Track 5 is now **complete (14 / 14)**. New hand-written lessons with 5-question checks: Vehicle E/E
  Architecture; AUTOSAR Classic; AUTOSAR Adaptive; Automotive Ethernet, SOME/IP and TSN; LIN and
  FlexRay; Safety Mechanisms in Firmware; SOTIF (ISO 21448); ISO/SAE 21434; Secure Boot and HSMs in ECUs;
  Over-the-Air Updates; Bootloaders and Flashing over CAN.
- Every C example was compiled with `gcc -Wall -Wextra -Werror` and run against host tests with
  assertions: an AUTOSAR E2E-style CRC-8 (SAE J1850 check value 0x4B) with alive-counter checks for repeated and lost frames,
  ISO-TP segmentation and reassembly (sequence wrap and frame loss), bootloader validity decisions, LIN
  protected IDs and enhanced checksums, a SOME/IP message whose bytes tshark's dissector decodes
  correctly, SecOC with truncated freshness and CMAC (the AES-CMAC matches RFC 4493's test vector), COM
  signal packing whose bytes match cantools for the same DBC layout, an RTE runnable against a mock RTE,
  an OTA A/B trial-boot and multi-ECU campaign state machine (power loss, failed install, failed self-test),
  and attack-potential feasibility rating. Each lesson's C blocks were checked line by line against the
  tested sources. Numbers in worked examples (CAN and Ethernet frame times, Poisson validation distances)
  were computed, not estimated. The TARA risk matrix is explicitly labelled as an organisation-defined
  example.
- Coverage: 91 / 104 complete.

### 2026-12-20 — Lessons: Avionics System Design completed (8 new lessons)
- Track 6 is now **complete (11 / 11)**. New hand-written lessons with 5-question checks: Federated vs
  IMA; Redundancy and Voting; DO-254; ARP4754A and ARP4761; MIL-STD-1553; AFDX / ARINC 664 Part 7;
  Deterministic Scheduling and WCET; Coding Standards and Static Analysis.
- Every C example was compiled with `gcc -Wall -Wextra -Werror` and run against host tests with
  assertions: a triplex mid-value-select voter with miscompare persistence and latching (including
  INT32 extremes), a fault-tree evaluator (latent-failure example computed for two check intervals),
  MIL-STD-1553 command/status words, odd parity and Manchester chips, AFDX VL bandwidth, the ARINC 664
  jitter bound, integrity checking and first-valid-wins redundancy management, a cyclic executive with
  overrun detection, and rate-monotonic utilisation and exact response-time analysis.
- The static analysis lesson's tool output is real: GCC 13, cppcheck 2.13 with its MISRA add-on, and
  Frama-C Eva (installed in the session) were run on the lesson's code. The add-on flags exactly the
  annotated rules in the non-compliant example; Eva finds the out-of-bounds read and division by zero
  that GCC and plain cppcheck miss, and proves the fixed version free of them at higher precision.
- Coverage: 99 / 104 complete.

### 2026-12-20 — Lessons: Senior Interview Preparation completed; curriculum complete
- Track 7 is now **complete (7 / 7)**, and with it the whole curriculum: **104 / 104** lessons are
  hand-written with checks. New lessons: Concurrency, Interrupts and RTOS Questions; Debugging Scenario
  Questions; Worked Example: A Battery-Powered Data Logger; Senior Behavioural Interviews; Technical
  Leadership and Design Reviews.
- Code checks: the lock-free SPSC queue passes a 5-million-item two-thread stress test with no
  ThreadSanitizer reports; the 64-bit tick read is tested with a counter wrap injected between its two
  reads; the ISR event-flag fix is tested; the Cortex-M crash record is host-tested (power-up garbage
  rejected, a valid record taken once, a corrupted one rejected) and the HardFault handler compiles for
  Cortex-M4 with clang; the data logger's power budget figures come from a tested calculator.
- Tests: with no planned lessons left, the E2E global setup and the seed integration test now seed two
  hand-written lessons as outlines in the test database only (ADR-021), so AI generation and the
  planned-lesson page stay covered.
- Coverage: 104 / 104 complete.

### 2026-12-20 — Curriculum audit and interview readiness (phase 10)
- **Audit first.** `docs/curriculum-audit.md` (inventory, assessment mechanisms, structural problems,
  baseline 3.8 / 10), `docs/curriculum-gap-analysis.md` (areas A–H, top 20 gaps by priority) and
  `docs/role-skill-matrix.md` (20 skill groups against 8 target roles from real postings).
- **Curriculum.** Ten tracks (ADR-022). 29 new hand-written lessons with checks, covering:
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
- **Interview readiness engine** (`/interview`, ADR-023):
  - 37 drills in 12 categories and 5 levels, with rubrics, critical items, randomised follow-ups
    and model answers
  - timed, untimed and study modes; mock loops of four drills
  - readiness per role with recency decay, down-weighting of repeats, level caps and a calibration
    penalty from confidence ratings
  - drill C code was checked with ASan/UBSan, and the bitmap allocator against a reference model
    over 20,000 random trials; response-time and occupancy figures were recomputed independently
- **Lesson checks** shuffle question and choice order on every attempt, and need a confidence rating
  before checking (ADR-024).
- **Studio.** 6 new scenarios (13 in total): emergency autoland, FMS, EV BMS, ADAS perception ECU,
  GPU firmware scheduler, robot autonomy compute (ADR-026).
- **90-day plan** (`/plan`, ADR-028). Diagnostic week, role-weighted depth blocks frozen at week 5,
  simulation weeks, and a daily routine. Documented in `docs/90-day-learning-roadmap.md`.
- **Concept coverage matrix** (ADR-027), generated and checked in CI. A unit test rejects a note
  that calls a lesson "planned" when no outline exists: this caught two invented slugs in the map.
- **GPU code is compiled, not run** (no GPU here): clang for `sm_80` plus NVIDIA `ptxas` (ADR-025).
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
  the GIC, RCU, ACPI/UEFI and trace are missing; there are no QEMU kernel labs and no GPU execution;
  scores are self-assessed; staff-level drills are thin.

### 2026-12-21 — Audit branch merged with `main`
- `main` had completed Automotive, Avionics and Interview Preparation (PRs #10–#12) in parallel.
  Four lessons existed on both sides (WCET, redundancy and voting, ARP4754B/ARP4761A, senior
  behavioural interviews): the audit versions and their checks were kept (ADR-029). `main`'s WCET
  check was dropped from the Avionics bank because the lesson moved to the safety track. `main`'s
  planned-lesson ADR keeps ADR-021, and the audit ADRs became ADR-022 to ADR-028.
- The concept map now uses the merged lessons: MISRA/static analysis, DO-254 and SOTIF moved
  from gap to partial (lessons, no practice yet). Concepts: 60 covered, 18 partial, 5 gaps.
- Coverage: 129 / 136 complete; 7 planned (GIC, UEFI/ACPI, RCU, co-debugging/trace, boot-failure
  debugging, GPU subsystem architecture, systems data structures).

### 2026-12-21 — Duplicate content removed (follow-up to PR #13)
- Worked through `docs/pr13-lesson-overlap.md` (ADR-030):
  - The repeated sections in four lesson pairs are now short summaries with a link to the lesson that
    owns the topic. `rt-schedulability-analysis` has a new "Debug this" case, an incomplete task model;
    its response-time figures were computed with the lesson's algorithm and checked by hand.
  - 24 in-prose references became links with exact titles.
  - 25 "Background" / "Going deeper" pointers were added across the 11 partially overlapping pairs.
- Check questions: the 4 near-duplicates from the review, plus 16 more found by comparing all 680
  questions, were replaced with questions on material only their lesson teaches (21 replaced in total,
  including the fence question whose section moved). No pair now scores above 0.51, and the
  remaining pairs above 0.40 test different facts.
- New `tests/unit/lesson-links.test.ts`: every link must reach a hand-written lesson, with its
  current title and an existing section.

### 2026-12-21 — Full project status audit (no feature work)
- Evidence-based audit of code, content, tests, CI and the live site. Reports:
  `docs/project-status-report.md`, `docs/feature-completion-matrix.md`, `docs/curriculum-status-report.md`,
  `docs/pending-work-register.md`, `docs/technical-debt-register.md`, `docs/remaining-development-roadmap.md`.
- Ran in this session, all green: secret scan (403 files), coverage check, ESLint, `tsc`, Vitest 198 tests /
  26 files (Postgres 16, real gcc runner), `next build`, Playwright 35/35. `npm audit --omit=dev`: 0.
- **Production is behind `main`.** The live stylesheet lacks CSS added in PR #6 and PR #13 while all other
  chunks match a fresh build, so the live build is from a commit ≤ `2a1147e` (PR #5): 25 lessons instead of
  129, no `/interview` or `/plan`. Owner action: re-run the installer (PW-01). No version endpoint exists to
  check this directly (PW-02).
- Other findings: AI features verified only in mock mode; `main` not branch-protected and Dependabot off;
  no monitoring; backups/off-site unconfirmed; 100 of 129 lessons lack references; 14 shallow lessons remain.
- No production system was touched; no critical security issue required an immediate fix.

### 2026-12-21 — Phase 1 (audit follow-up): production verifiability, sessions, usage fix
- **PW-02** `/api/version` serves the commit baked into the image (`GIT_SHA`); `deploy.sh` rolls back a
  release whose version differs and checks the public URL; CI builds the image with the SHA.
- **PW-16** server-side sessions (`auth_session`, migration `0006`): sign-out revokes, Settings lists
  devices and signs out the others; `requireSession()` now runs in all 85 query functions; proxy no
  longer bounces `/login` (avoids a loop for revoked cookies). Owner must sign in once after deploying.
- **PW-17** confirmed the audit's suspected bug with a test that failed on the old code; failed or
  aborted streams now record usage from the last snapshot.
- **PW-04** structured error log lines + optional `ERROR_WEBHOOK_URL`; backup `Uptime` workflow.
  **PW-05** CodeQL workflow, `dependabot.yml`. **PW-07** `npm run ai:smoke` (not run: needs the owner's
  key). **PW-33** docs drift. Owner copy-paste steps: HANDOFF §9.
- Ran: `npm run verify` (secrets, coverage, lint, types, 222 Vitest tests in 30 files, build) and
  Playwright 36/36, all green. Docker image build and deploy rehearsal run in CI.

### 2026-12-21 — Phase 3 (audit follow-up): PW-08, the seven missing lessons
- Wrote `gic-interrupt-controller`, `rcu-in-depth`, `uefi-acpi-platform-firmware`, `hw-sw-co-debugging`,
  `boot-failure-debugging`, `gpu-subsystem-architecture` and `systems-data-structures`, each with a
  6-question check (42 questions, checked against existing checks for duplicates), references,
  a debug scenario and links in place of repeated material (ADR-030). Concept map: GIC, ACPI/UEFI and
  trace moved from gap to partial; concepts are now 60 covered, 21 partial, 2 gaps.
- Code in the lessons was compiled (clang for aarch64 and thumbv7em with CMSIS headers; kernel modules
  against linux-headers 6.17; the SSDT with iasl) or run on the host under ASan/UBSan. Not checked:
  running on real hardware, and the rendering on a phone beyond the E2E suite.
- Curriculum: 136 / 136 complete; curriculum score 77 % → 80 %.

### 2026-12-21 — Phase 3 (audit follow-up): PW-10, references in every lesson
- Added a `## References` section to the 100 lessons without one (every track), naming primary sources:
  ISO/SAE/RTCA/ARINC standards, Arm architecture and vendor manuals, Linux kernel documentation,
  and standard books. Every kernel documentation path was checked to exist upstream (one moved path fixed).
- New `tests/unit/lesson-references.test.ts`: every lesson needs a References section with at least two
  entries, as the last section. Checked that it fails for a lesson with one entry.
- Curriculum score 80 % → 91 %. Not done: re-reading each citation against every claim in its lesson.

### 2026-12-21 — Phase 3 (audit follow-up): PW-09, the 14 shallow lessons
- Expanded `volatile-and-mmio`, `nvic-and-isrs`, `uart-basics`, `pointers-and-memory-layout`,
  `cpp-zero-cost-abstractions`, `tasks-and-scheduling`, `kernel-locking`, `caches-and-coherency`,
  `exception-levels-and-trustzone`, `gpu-architecture-overview`, `power-thermal-management`,
  `iso-26262-fundamentals`, `do-178c` and `arinc-653-partitioning`: each has worked examples, a
  "Debug this" failure analysis and an interview answer (now 1 300–1 700 words each, from 400–900).
- The examples were checked, not just written. Cortex-M code was compiled with clang against the CMSIS
  and STM32F4 headers, with the generated assembly quoted; a kernel module was built against the 6.17
  headers; host programs were run under ASan/UBSan: strict aliasing at -O0 vs -O2, a thermal PI loop
  with and without anti-windup, an MC/DC pair checker, an ARINC 653 frame checker and an overflow-safe
  range check. The lockdep report format and the SMCCC encoding were checked against kernel source.
- Material repeated from other lessons was replaced by links (UART ring buffer, boot chain, RCU, DMA
  cache maintenance, stack painting, register templates). `tests/unit/lesson-depth.test.ts` guards the
  new sections. Curriculum score 91 % → 93 %. Not done: new check questions for the added material.

### 2026-12-21 — Phase 2 (audit follow-up): PW-13, offline changes sync
- Lesson-check attempts, completion toggles and new notes now work offline: they are queued in a
  device outbox (`src/lib/outbox.ts`, localStorage) and replayed to the new `POST /api/sync` on load,
  reconnect, foreground and "Sync now". A banner shows what is waiting. The quiz is scored on the
  device, so the result shows immediately.
- Exactly-once replay: each entry's client id is recorded in `client_mutation` (migration `0007`) in
  the same transaction as the change; `db()` joins a transaction opened by `inTransaction()`. Offline
  work is back-dated to when it happened (clamped; >30 days rejected). Sign-out clears the outbox after
  a confirmation if anything is unsynced. ADR-033.
- Tests: 9 unit (schema, timestamps, outbox batching, failure handling), 3 integration (idempotent
  replay, back-dated XP, rejection, transaction rollback), 2 E2E (offline quiz synced on reconnect;
  offline note and completion surviving a reload). Not covered: note deletion, reviews, drills, Studio.

### 2026-12-21 — Phase 2 (audit follow-up): PW-12, search page
- New `/search?q=` page: the local BM25 index (`src/lib/learning/search.ts`) over every lesson section,
  server-rendered, no AI call, so it works with the tutor off. Up to 25 hits, each linking to
  `/lessons/<slug>#<anchor>` with a plain-text excerpt; lessons whose body is AI-written carry an
  "AI-written" label (`searchCorpus()` now returns `contentSource`).
- `parseSearchQuery` normalises `?q=` (first value, whitespace collapsed, 200-character cap).
- Linked from the Learn header (search icon), the More page and the desktop sidebar; the Learn tab
  stays highlighted on `/search`.
- Tests: 5 unit (query parsing, stop-word-only query), 4 E2E (search from Learn and open the hit at
  its anchor; no-match message with markup shown as text; reachable from More; the roadmap check
  that "dma_map_single" ranks `linux-dma-api` first).

### 2026-12-21 — Phase 2 (audit follow-up): PW-14, daily plan
- "Today" card on the dashboard and on `/plan`: due cards, then items left from earlier weeks, then
  this week's share spread over the days left, within a daily time budget (ADR-034). Pure
  `todayPlan()` in `src/lib/learning/plan.ts`; `todayView()` / `setDailyMinutes()` in
  `src/lib/db/queries/plan.ts`.
- Budget stored on the plan (`study_plan.daily_minutes`, migration 0008, default 45), chosen on `/plan`
  from 15 min to 2 h. With no plan, the dashboard offers to start one.
- Tests: 10 unit (never over budget for any budget/day/card load; cards capped; share rises after missed
  days; earlier weeks first; skip-and-continue; clamping), 2 integration (stored budget, completed
  items drop out, catch-up after a missed week), 1 E2E (budget changes on `/plan`, 15 min shows what
  is next, the dashboard follows).

### 2026-12-21 — Phase 2 (audit follow-up): PW-37, study profile
- Settings has a "Study profile" form: target role and daily study time (with the weekly total in
  hours). It edits the active plan in place (`saveStudyProfile()`; the role change keeps progress and
  a frozen depth order), or starts the plan when there is none (ADR-035).
- `dailyBudgetSchema` (zod) now validates budgets for both the `/plan` buttons and the profile form.
- Tests: 2 unit (weekly hours, budget parsing), 1 integration (start from the profile, then edit in
  week 6 keeping progress and the frozen order), 1 E2E (change role and time in Settings, `/plan`
  follows).

### 2026-12-21 — Phase 2 (audit follow-up): PW-15, viewports and accessibility
- New Playwright projects `small-phone` (360 px, dark) and `desktop` (1280 px) run
  `tests/e2e/responsive.spec.ts`: 20 pages plus sign-in, each checked for sideways scrolling, the
  right navigation for the width, and serious/critical axe violations (ADR-036). 60 checks in all.
- The first run failed on most pages. Fixed: light accent `#0f9d7a` → `#047857` and warn
  `#b45309` → `#92400e` for 4.5:1 contrast; scrolling code blocks are keyboard-focusable; the
  loading skeleton's `aria-label` now sits on `role="status"`; the flashcard button no longer hides its
  question behind an `aria-label`; a 75 %-opacity label made solid.
- Phase 2 of the audit roadmap is complete (PW-12, PW-13, PW-14, PW-15, PW-37).

### 2026-12-21 — Phase 3 (audit follow-up): PW-11, automotive and avionics practice
- Six interview drills in `src/lib/learning/drill-bank-3.ts`, each with a rubric (critical items
  marked), a model answer, pitfalls and 3–4 follow-ups, every claim taken from the linked lessons:
  MISRA C review of a defective function (with a compliant rewrite), a CAN node going bus-off, a UDS
  reflash trace (single response-pending; TransferData over maxNumberOfBlockLength), AUTOSAR RTE/COM
  integration bugs (never-received signal, Intel/Motorola byte order, RTE bypass), a DAL A FPGA
  verification plan review (DO-254), and SOTIF phantom braking with a validation-target estimate.
- Lesson pages show "Practise in an interview drill" for drills that list the lesson; Timed and
  Study start the drill from there.
- Concept map: MISRA, DO-254 and SOTIF are now covered; new covered concepts for in-vehicle networks
  (CAN, ISO-TP, UDS) and AUTOSAR Classic. Matrix 65 covered / 18 partial / 2 gaps (was 60 / 21 / 2).
  Curriculum score 93.5 % (practice linked for 77 / 136 lessons).
- Tests: 3 unit (`drill-coverage.test.ts`), existing drill-bank structure tests cover the new drills,
  1 E2E (start the UDS drill from its lesson in study mode).

### 2026-12-21 — Phase 4 (audit follow-up): PW-19, licence attribution
- The source explorer and source lessons show the repository's licence at the pinned commit
  (`repoLicense()`, GitHub's licence detection with `?ref=<sha>`, cached per SHA) and the file's own
  `SPDX-License-Identifier` tag when present (`spdxFromHeader()`), in a shared `LicenceNote` (ADR-037).
  Unidentified licences link to the file instead of guessing; a failed lookup degrades to a notice.
- Fake GitHub gained a `LICENSE`, the licence endpoint and an SPDX-tagged `src/gpio.c`.
- Tests: 3 unit (response parsing incl. NOASSERTION and bad paths; SPDX tags in C, shell and markup
  comments; rejection of non-SPDX text), 1 integration (MIT at the SHA, none at another SHA, null when
  rate limited), 1 E2E (repository licence link and the file tag).

### 2026-12-21 — Phase 4 (audit follow-up): PW-18, repository-grounded tutor
- "Ask the tutor" on a line selection in the source explorer opens a thread pinned to
  `{owner, repo, sha, path, startLine, endLine}` (`chat_thread.source`, migration 0009). The excerpt
  and its licence note are shown above the chat.
- Every turn re-reads the lines at the SHA (Postgres file cache) and sends them in the system prompt as
  untrusted data, with citation rules. The UI turns `[L12]` / `[L12-L18]` into permalinks only when
  inside the excerpt; anything else reads "outside the attached excerpt, not verified" (ADR-038).
- Mock-verified only: the live prompt has not been run against the API (PW-07).
- Tests: 3 unit (range validation; linking and unverified marking; code fences and links untouched),
  2 integration (excerpt and prompt block from the fake GitHub; source stored on the thread), 1 E2E
  (select lines → ask → linked citation at the SHA, flagged out-of-range citation, survives reload).

### 2026-12-21 — Phase 4 (audit follow-up): PW-20, debugging assistant
- New `/debug` page (linked from More). `decodeDump()` in `src/lib/learning/crash-decode.ts` is pure
  and needs no AI: Cortex-M CFSR/HFSR bits, MMFAR/BFAR only when their VALID bit is set, near-zero
  addresses as NULL dereferences, EXC_RETURN (stack and frame type) and the Thumb bit; Linux NULL and
  paging faults (poison patterns as use-after-free), faulting function, taint flags, scheduling while
  atomic, lockups, BUG_ON/WARN, KASAN and the call trace; first error and watchdog/brown-out resets in
  logs. Each finding links to a hand-written lesson section.
- "Decode and analyse with AI" adds causes with quoted evidence, next steps and up to three lessons,
  filtered to an allowed list (`analyzeDump`, feature `debug_analysis`; the dump is fenced as untrusted).
  Nothing pasted is stored (ADR-039). Four samples are built in.
- Tests: 12 unit (`crash-decode.test.ts`, including a check that every lesson section exists), 3 E2E
  (`debug.spec.ts`), 1 AI-off E2E, and `/debug` added to the viewport and axe sweep.
- Mock-verified only for the AI part (PW-07).

### 2026-12-21 — Phase 4 (audit follow-up): PW-21, AI feedback on drills and code
- Drill review pages offer "Get AI feedback": the AI scores the answer against the rubric and the
  follow-up key points, with a comment per item and things to say differently. Its scores show beside
  each self-score row ("AI suggests: …"), and a button fills them in; only scores the learner saves
  count towards the score and readiness (ADR-040). Stored in `drill_attempt.ai_feedback`.
- Exercises show the latest run under "Code review"; "Review this code" asks the AI to explain failures
  or risks by line without writing the full fix. Out-of-range lines are dropped. Stored in
  `exercise_submission.ai_review` (migration 0010).
- Also fixed a flaky offline-sync E2E: concurrent outbox flushes now share one request.
- Tests: 4 unit (prompts fence answers and code; mocks match schemas), 4 integration (unknown ids
  dropped, scores clamped, feedback never sets the score, blank answers 0, code-review line filter,
  debug-analysis slug filter), E2E in `interview.spec.ts`, `platform.spec.ts` and `ai-off.spec.ts`.
- Mock-verified only (PW-07).

### 2026-12-21 — Phase 4 (audit follow-up): PW-22, repository registry (partial)
- "Save and index" on a repository's root stores it (`saved_repo`) and every file path at the pinned
  commit (`repo_file`, from one `git/trees/<sha>?recursive=1` call, capped at 20 000 with truncation
  shown) plus the README's opening prose, extracted without AI. Re-index moves the pin to the latest
  commit of the branch. Saved repositories are listed (and removable) on /explore; the repository page
  finds files by name in the index (ADR-041).
- Not done (register): multi-file source lessons and search inside file contents.
- Tests: 4 unit (tree parsing and caps, README choice, excerpt, ranking), 2 integration (index,
  re-index, removal cascade; nothing saved on a GitHub error), 1 E2E (save → find → open → list → remove).

### 2026-12-21 — Phase 5 (audit follow-up): PW-23, code editor
- Exercises use CodeMirror 6 (`src/components/code-editor.tsx`): C highlighting in the same palette
  as lesson code blocks, line numbers, bracket matching and closing, auto-indent, undo history, Tab to
  indent, Ctrl/Cmd+Enter to run. It loads on demand (about 66 KB gzipped, only on exercise pages);
  until then, if it fails, or when "Plain text" is chosen (remembered per device), the textarea is used.
- axe found the default highlight colours and the scroller; both fixed (lesson palette, focusable
  content).
- Tests: `platform.spec.ts` types the solution into CodeMirror, runs it, and checks the plain-text
  toggle shows the exact saved draft and is remembered across a reload; the axe sweep covers the page.
- Not merged that day: that E2E failed about half the time.

### 2026-12-23 — PW-23 finished
- Cause of the flake: logging each run's request body showed the editor really held the solution *followed by
  the starter*. Playwright's `fill()` selects the DOM text and then inserts; CodeMirror sometimes restored
  its own cursor in between. The new test helper selects and inserts through the editor (14/14 probe runs
  correct, 5 of 12 wrong before).
- Three app bugs found while looking, all fixed: an older React render could overwrite newer keystrokes (only
  Reset now pushes text into the editor); editing back to the original text was not autosaved; undoing to
  the saved text left the status on "Editing…". New E2E: fast typing, autosave, reset.
- Tests: the full Playwright suite passed three times, 118/118 each, no retries. The three runs were side by
  side, each complete, in the normal order and on its own database.

### 2026-12-23 — PW-24, C++ exercises
- The runner compiles C++20 (g++, no exceptions or RTTI) and exercises carry a language (migration 0012, ADR-043).
- Six C++ exercises: interrupt guard, fixed-capacity vector, typed register fields, `Result<T, E>`, move-only DMA
  channel, delegate. Every solution passes without warnings and also under ASan/UBSan with
  `-Wpedantic -Wconversion`; every starter compiles and fails.
- The C++ object model concept is no longer marked shallow in the concept map.

### 2026-12-23 — PW-25, more coding labs
- 13 new C labs (35 exercises in total). Every technical track now has at least two and Embedded Linux has four;
  a unit test enforces it. GIC, RCU, trace, and state-machine concepts now have applied practice.
- Every solution passes without warnings and under ASan/UBSan; every starter compiles and fails.
- The integration test caught one wrong harness (a simulated clock that started after its own overflow).

### 2026-12-23 — PW-26, runner hardening
- A probe inside the hardened container showed that a submitted program could open sockets, signal the server, exec other
  binaries and read the runner token. All four are closed (ADR-045), with nine new checks in the CI smoke test.
- "Memory checks" runs an exercise with ASan and UBSan and shows the report. All 35 solutions pass in this mode, also in
  the real image at 0.5 CPU and 256 MB.

### 2026-12-23 — PW-28 and PW-29, Studio diagrams and silicon scenarios
- Architecture diagrams typed as text and drawn while typing, saved with the session, shown in the review and part of the AI
  review prompt (ADR-046, migration 0013). No new dependency.
- Three semiconductor scenarios with worked numbers: post-silicon bring-up plan, power sequencing controller, and fuse and
  key provisioning at a contract manufacturer. 16 scenarios in total.

### 2026-12-23 — PW-30, coding drills that run
- Seven coding and DSA interview drills are answered in the code editor and run against hidden tests. The result is stored
  and counts for half of the main score; code that fails a test can't pass, whatever the self-scores say (ADR-047).
- Two new DSA drills: cleaning up a boot memory map, and ordering drivers by their dependencies.
- The code blocks in the model answers are what CI runs, so a shown answer can't be wrong unnoticed. Thirteen altered solutions
  were used to check the tests: ten of the eleven bugs were caught (the other two were valid alternatives), and the missed one (rounding) led to a stricter check.

### 2026-12-23 — PW-31, story bank
- `/interview/stories`: write your own STAR stories, see which of eight competencies they cover, and practise them against 24
  questions with a timer and the lesson's six-point rating (ADR-048). Two new behavioural drills.

### 2026-12-23 — PW-32, Linux and GPU drills
- 20 new drills: Linux drivers and GPU go from three to eight each, and every category has at least five (a unit test enforces it).
- Many start from evidence: an ASan report, GDB backtraces, `buddyinfo`, a logic capture, a disassembled SSDT, `cyclictest` output.
  The ASan report and the backtraces come from real runs, the SSDT compiles with `iasl`, and the ring and timestamp fixes
  were tested on the host. The other logs are written scenarios.
- The nine concepts that were partial only for lack of an applied drill are now covered.

### 2026-12-23 — PW-22 finished: lessons over several files, search inside files
- A source lesson can combine up to four excerpts from different files at the same commit. Each AI citation must name a file
  and lie inside that file's excerpt; anything else is dropped (ADR-049, migration 0016).
- A saved repository can be searched inside its files, in the folder being viewed. A search downloads at most 80 new files,
  keeps them, and says how many of the folder's files it covered.

### 2026-12-23 — First parallel batch: eight labs and a data download
- Four Linux driver labs (threaded interrupt on a shared line, `regmap` update with a cache, I²C transfer with bounded retry, DMA mapping
  with unwinding) and four protocol labs (ISO-TP reassembly, LIN identifier and checksum, CAN signal extraction, MIL-STD-1553
  command words). 43 exercises in total. Kernel services are simulated and each prompt names what is simplified.
- "Download my data" in Settings: one JSON file with everything the learner created (ADR-050). Export only.
- Built by three agents at once with the new `parallel-batch` skill (ADR-051), then reviewed, integrated and verified together.
- The live site was confirmed on `b917452` after the owner's re-install (PW-01).

### 2026-12-23 — README rewritten for personal use
- The README is now a study guide for the owner: rules, a 15-minute routine, what to use when, and how to update the site.
  Outdated counts and file paths are gone. A dated "Current stage" table lists what is done and what is waiting. No app changes.
- Direction from the owner: less time, more impact, mostly on a phone; open to all five role families, within three months. Proposed next: a 10-minute interviewer (not built).

### 2026-12-23 — Skills and hooks for Claude Code sessions
- Added the skills `ponytail`, `socratic-tutor` and `frontend-design`, and three hooks: prepare the session, scan for secrets before a commit,
  lint and typecheck before finishing (ADR-052). No app changes.
- Each hook was run by hand, passing and failing: a broken set-up script, a type error and a fake API key.

### 2026-12-23 — Reset study profile
- "Reset study profile" in Settings clears the target role, daily time and 90-day plan after a confirmation, so a new plan starts at
  day 1. All plan rows are removed, so an older plan can't become active again. Lessons, scores, notes and cards are kept.

### 2026-12-23 — Deploy key limited to this app
- `deploy/setup-ci-key.sh` creates the GitHub Actions key and prints the four secrets. On the server the key can only run
  `deploy <commit on main>` (`deploy/ci-gate.sh`, ADR-053). The workflow reports an unreadable key before connecting.
- Not yet proven on the VPS: the first real run failed at login because the saved key was unreadable. Nothing changed there.

### 2026-12-23 — Website design skills
- Added `hallmark`, `astryx`, `hairline-create`, `hairline-adopt` and `unslop`, and the 21st.dev MCP server in `.mcp.json` (ADR-054). No app changes.
- Tailwind had picked up class names from the skill files (CSS grew from 40 KB to 55 KB), so `.claude` is now excluded from it, from ESLint and from the Docker build.

### 2026-12-23 — Merges deploy by themselves
- The Deploy workflow now runs when CI passes on `main` (ADR-055). The manual button stays for older commits. The deploy key from
  ADR-053 works: three manual deploys succeeded today. The first automatic deploy is still to be confirmed.

### 2026-12-28 — Password reset
- Settings creates a one-time recovery code; "Forgot password?" on the sign-in page uses it to set a new password (ADR-056,
  migration `0017`).

### 2026-12-28 — Plainer Home screen and two wrong counts
- Home: removed the "Keep building" headline, the gradient card, the streak pill and the second copy of lesson progress. Streak and best streak
  are now in "This week". No data was removed except the progress percentage, which is now shown as "x of y".
- Learn counts its tracks instead of saying "Seven" (there are ten). The Embedded Linux description no longer says "Eight modules" (there are nine).
- Practice lost its slogan subtitle.

### 2026-12-28 — Design audit fixes (ADR-058)
- Studio answers survive a lost connection, a reload and leaving the page; failed grades and self-scores show an error instead of crashing.
- Keyboard: quiz answers are native radios, flashcards keep focus, and self-score options and the plain editor show focus.
- Plan, interview and debugging pages are in the navigation; tap targets are at least 44px high; no sideways scrolling at 200% text.
- Flatter lists and plainer copy on Learn, Practice, More, Exercises and Studio. Notes ask before deleting. Reduced motion is respected.
- Saving a bookmark in a lesson no longer jumps back to the last saved reading position.

### 2026-12-28 — More website design skills
- Added `design-taste-frontend` (Taste Skill), `impeccable`, `react-bits` and eight `gsap-*` skills (ADR-057). No app changes and no new dependencies.

### 2026-12-29 — Interactive lesson scripts, player design and two animation skills
- Scripts for the four week 1 lessons, set in GPU firmware and Linux drivers: `docs/superpowers/specs/2026-12-29-week-1-lesson-scripts.md`.
- Lesson player with lesson 1, "The address that jumped" (ADR-060), opened from the plan, Today and the lesson page. After the owner's first trial:
  one example (our image) runs through the whole lesson, films wait for Next, key terms are green and numbers are in hex.
- Lessons 2 to 4 in the player, on the same rules: "The check that arrived too late" (one job), "The engine that was always busy" (one copy
  engine) and "Same message, two readers" (one 24-byte message). All four week 1 lessons can now be played.
- Corrected the volatile lesson: `uint32_t *volatile` doesn't hang a direct polling loop (GCC 13.3, x86-64 and RISC-V). It works by luck,
  until the pointer is copied to a plain one.
- Added the `animaxxing` and `gsap-nextjs` skills (ADR-059).

### 2026-12-29 — Interactive lessons for week 2
- All five week 2 lessons can now be played: "The flag that arrived first" (one message), "Four slots, no lock" (one ring), "The doorbell that
  rang too early" (one GPU job), "The urgent task that had to wait" (three tasks) and "The bug that hid when you looked" (one buffer pool).
  Outlines and checked facts: `docs/superpowers/specs/2026-12-29-week-2-lesson-scripts.md`. No change to the player itself.

### 2026-12-29 — Every interactive lesson passes a cold read
- The owner got lost on screens 6 and 7 of "Four slots, no lock". Both are rebuilt: the idea is shown first, then one small question follows.
- A separate reader that sees only the pictures went through all nine lessons and found 13 more screens like that in seven of them. All are
  fixed, and the last round has no `lost` screen.
- New `cold-read` skill (ADR-061), required before a PR with an interactive lesson. The play tests can save a picture of every step.
- After a tap, the player scrolls the answer into view.

### 2026-12-30 — Fixes from a code audit (ADR-062)
- Exercise code survives a lost connection and a reload. Notes and quizzes done offline are kept even when the phone's clock is wrong.
- Days, streaks and the plan follow India time. A quiz attempt is saved completely or not at all.
- Stricter sign-in limit and a stricter check of the page opened after sign-in.

### 2026-12-31 — Review of every interactive lesson from week 3 on
- The owner studies from these lessons later and doesn't want to see them first, so Claude reviewed all 43. Every number was worked out again, and
  doubtful points were compared with the written lessons. Four things were wrong and are fixed: a second doorbell doesn't run a GPU job twice, a wrong
  register address doesn't always give an error, the airspeed's write in the second window came 1 ms too late, and a coin battery doesn't give 3.3 V.
- New cold readers read all 43. Two had a `lost` screen: the job number that isn't done yet, and the time limit for the heater. The films show both
  first now. About 20 more lessons got a clearer sentence or one more film step.

### 2026-12-31 — Three corrections in the maths lessons
- Compared with the written lessons: the link's waiting times are for messages of mixed sizes, sleeping in a timer callback is a reported bug that
  can hang the computer (it doesn't always), and the clock lesson's second trap is another clock. The spec now lists the checked facts.

### 2026-12-31 — Interactive lesson for week 11
- The behavioural interview lesson can be played: "The story without an "I"". With it, every lesson in the 90-day plan has an interactive version.
  Outline: lesson 5 in `docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md`. No new kinds of screen.
- Cold readers found one `lost` screen: what counts in a disagreement came up only in the question. The film shows it first now. The last two rounds found none.

### 2026-12-31 — Interactive lessons for Data structures and maths
- Four more lessons can be played: "The link that wasn't even full", "The clock that lost three hours", "The heater that went cold" and
  "The alarm that wasn't allowed to wait".
  Outlines and checked facts: `docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md`. No new kinds of screen.
- Cold readers needed four rounds. They found four questions whose key idea came up only in the question or was never shown (one in the link,
  two in the clock, one in the heater), and a wrong explanation in the heater lesson. Those ideas are now shown one screen earlier. The last round found no `lost` screen.

### 2026-12-31 — Interactive lessons for System design
- Five more lessons can be played: "The brake that was late once", "The 45 minutes that ran out", "The plane that lands alone", "The update that
  went silent" and "The sensor that died after four weeks".
  Outlines and checked facts: `docs/superpowers/specs/2026-12-31-system-design-lesson-scripts.md`. No new kinds of screen.
- Cold readers found no `lost` screen in the first round.

### 2026-12-31 — Interactive lessons for Safety
- Five more lessons can be played: "The brake that braked by itself", "The wheel that turned by itself", "The warning that passed every test",
  "The check that came too rarely" and "The sensor that shouted".
  Outlines and checked facts: `docs/superpowers/specs/2026-12-31-safety-lesson-scripts.md`. No new kinds of screen.
- Cold readers found one `lost` screen, fixed: a question about a function that takes all the processor's time, before that had been shown.

### 2026-12-31 — Interactive lessons for Real-time and WCET
- Five more lessons can be played: "The motor that jerked", "The report that was late on paper too", "The slot that was always long enough", "The
  airspeed that was too old" and "The arm that twitched".
  Outlines and checked facts: `docs/superpowers/specs/2026-12-31-real-time-lesson-scripts.md`. No new kinds of screen.
- Cold readers found three `lost` screens, all fixed: each asked about something that first appeared in the question itself.

### 2026-12-31 — Interactive lessons for GPU
- Six more lessons can be played: "The first job after sleep", "The filter that did everything twice", "The red that cost eight times too much",
  "The fast chip that had to wait", "The mouse that waited for the big job" and "The job that never said done".
  Outlines and checked facts: `docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md`. No new kinds of screen.
- Cold readers found two `lost` screens, both fixed: a choice between places that had not been shown, and an interview question with a word the
  lesson had never used.
- CI runs the lesson tests next to the other browser tests, so it stays under its 25 minutes (ADR-063).

### 2026-12-31 — Interactive lessons for Linux drivers and DMA
- Seven more lessons can be played: "The driver that was never called" (one fan), "The handler that outlived its clock" (the fan's driver being removed),
  "The handler that fell asleep" (one touch sensor), "The packet with the old bytes" (one packet), "The camera that stopped after one picture" (one
  camera), "The read that waited for itself" (one shared number) and "The crash that named its line" (one oops).
  Outlines and checked facts: `docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md`. No new kinds of screen.
- Cold readers found no `lost` screen in the first round.

### 2026-12-31 — Interactive lessons for week 4
- The four debugging lessons can now be played: "The print that hid the bug" (one pump that resets), "The number nobody changed" (one variable), "The
  crash that left a note" (one HardFault) and "The slow part nobody suspected" (one slow report).
  Outlines and checked facts: `docs/superpowers/specs/2026-12-30-week-4-lesson-scripts.md`. No new kinds of screen.
- Cold readers found no `lost` screen in the first round.

### 2026-12-30 — Interactive lessons for week 3
- All six week 3 lessons can now be played: "The sort that made it faster" (one loop), "The message that stayed old" (one receive buffer), "Two
  counters, one line" (two threads), "The alarm that had to wait" (one power alarm), "The handler that never let go" (one serial port) and "The
  request it trusted" (one request to the secure world).
  Outlines and checked facts: `docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md`. No new kinds of screen.
- Cold readers found two `lost` screens, both fixed: a question about a rule that had not been shown, and an interview question with an unexplained word.
- Corrected the NVIC lesson's receive code: after an overrun it stored the last byte twice.
- The owner asked for the remaining weeks one by one, with one PR each.

## Next up (backlog)

- A QEMU-based kernel-module lab in the runner (the biggest practical-experience gap).
- More staff-level drills, and C++ drills.
- AI review of drill answers as an optional second opinion on self-scores (AI-on only, budgeted).
- Compare `main`'s pre-merge versions of the four overlapping lessons (ADR-029) and fold in anything
  better.
- Diagrams in lessons. Web push reminders (VAPID keys need an owner decision). GHCR images (owner
  decision). Importing an exported file.
