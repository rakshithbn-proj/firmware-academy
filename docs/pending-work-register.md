# Pending Work Register

Audit date 2026-12-21, commit `ff5bda8`. Statuses are updated as work lands (last: Phase 1 code batch,
2026-12-21). Owner commands for PW-01/03/04/05/06/07/35/36 are in `docs/HANDOFF.md` §9. Evidence for each status is in
[feature-completion-matrix.md](feature-completion-matrix.md) and
[technical-debt-register.md](technical-debt-register.md).

**Priority.** P0 critical (blocks production use or serious security risk) · P1 essential for the intended
learning experience · P2 important enhancement · P3 future improvement.

**Effort assumptions.** One "day" = one focused engineer-day (~6 h) of implementation **including** tests
and docs, by someone (or an agent session) already familiar with the repo. Content estimates assume ~1 day
per new senior-depth lesson with its check, ~0.5 day per lesson expansion. Uncertainty: ±30 % for code,
±50 % for items marked †, which depend on a design choice not yet made. "Owner" means the work can only
be done by the owner (VPS, GitHub settings, API key).

| ID | Feature / Task | Current Status | What's Missing | Priority | Estimated Effort | Dependencies |
|---|---|---|---|---|---|---|
| PW-01 | Production on current `main` | BROKEN | Live build ≤ PR #5 (≈25 of 129 lessons, no `/interview`, `/plan`, tracks 5–7). Owner re-runs the installer, then verify | **P0** | 15 min owner + 30 min verification | Owner (VPS) |
| PW-02 | Version endpoint (`GIT_SHA` in image, `/api/version`) | COMPLETE (2026-12-21) | Done: `GIT_SHA` build arg → `/api/version`; `deploy.sh` rolls back on mismatch and checks the public URL; CI builds with the SHA | P1 | 2–3 h | — (makes PW-01 verifiable next time) |
| PW-03 | Backups: nightly cron, off-server copy, restore drill | PARTIAL | Cron/off-site unconfirmed; restore never tested in production | P1 | 0.5 d (mostly owner) | Owner (VPS, storage choice) |
| PW-04 | Uptime monitoring + error reporting | PARTIAL | Done: structured error logs, optional error webhook, backup `Uptime` workflow. Left: owner creates the 5-minute monitor (HANDOFF §9) | P1 | 0.5–1 d | Owner picks a monitor service (free tier fine) |
| PW-05 | Repo security settings | PARTIAL | Done: CodeQL workflow, `dependabot.yml`. Left: owner turns on branch protection, alerts, secret scanning (HANDOFF §9) | P1 | 1–2 h | Owner (GitHub settings) |
| PW-06 | Server RAM / disk / container health check | BLOCKED | Owner runs `free -h; df -h; docker compose ps; docker stats --no-stream` and shares output | P1 | 15 min owner | Owner (SSH declined to Claude) |
| PW-07 | Live AI smoke test | BLOCKED (owner key) | `npm run ai:smoke -- --yes-spend-money` written; needs the owner's key (HANDOFF §9) | P1 | 2 h + < $2 | Owner API key, budget cap |
| PW-08 | Write the 7 outline lessons + checks | COMPLETE (2026-12-21) | GIC, RCU, UEFI/ACPI, HW–SW co-debugging/trace, boot-failure debugging, GPU subsystem architecture, systems data structures. Each has a 6-question check, concept-map entries and references; its code was compiled (clang aarch64/thumbv7em, kernel modules against 6.17 headers, iasl) or run on the host under ASan/UBSan. Not yet: rendering checked on a phone, and practice exercises | P1 | 7 d | — |
| PW-09 | Expand the 14 shallow lessons | COMPLETE (2026-12-21) | Each now has worked examples (compiled for Cortex-M/kernel 6.17, or simulated on the host, with the real output quoted), a "Debug this" section and an interview answer; duplicated material replaced by links (ADR-030). Guarded by `tests/unit/lesson-depth.test.ts`. Checks not extended | P1 | 7 d | — |
| PW-10 | References for 100 lessons | COMPLETE (2026-12-21) | All 136 lessons have a References section with ≥2 primary sources (standards, Arm/vendor manuals, kernel docs, books), enforced by `tests/unit/lesson-references.test.ts`. Kernel doc paths checked to exist upstream; citations were not re-read clause by clause against each lesson | P1 | 3–4 d | — |
| PW-11 | Practice for Automotive / Avionics / Interview tracks | COMPLETE (2026-12-21) | Six drills (`src/lib/learning/drill-bank-3.ts`): `misra-code-review`, `can-bus-off-debug`, `uds-flash-nrc`, `autosar-signal-integration`, `do-254-fpga-review`, `sotif-aeb-triggering`; lesson pages now list the drills that practise them. Tests: `tests/unit/drill-coverage.test.ts`, `tests/unit/readiness.test.ts`, E2E `interview.spec.ts`. Not covered: runnable (graded) exercises for these topics; drills stay self-scored | P1 | 3 d | — |
| PW-12 | Search page | COMPLETE (2026-12-21) | `/search?q=` over the local BM25 index of every lesson section (no AI); hits deep-link to the anchor, AI-written lessons labelled; linked from Learn, More and the desktop sidebar. Tests: `tests/unit/search.test.ts` (query parsing), `tests/e2e/search.spec.ts`. Not covered: notes, cards, source files | P2 | 0.5–1 d | — |
| PW-13 | Offline progress sync | COMPLETE (2026-12-21) | Outbox (localStorage, ADR-033) for quiz attempts, completion and new notes; replayed on load/reconnect/foreground to `/api/sync`, applied exactly once (client id recorded in the same transaction). Tests: `tests/unit/offline-sync.test.ts`, `tests/integration/offline-sync.test.ts`, `tests/e2e/offline-sync.spec.ts`. Not covered: note deletion, reviews, drills, Studio | P2 | 2–3 d | — |
| PW-14 | Daily plan (per-day schedule, time budget) | COMPLETE (2026-12-21) | `todayPlan()` in `learning/plan.ts` (ADR-034): due cards (≤ ⅓ of budget), then earlier weeks' leftovers, then this week's share over the days left; greedy within the budget, never over it. Budget on `study_plan.daily_minutes` (migration 0008), set on `/plan`; "Today" card on the dashboard. Tests: `tests/unit/daily-plan.test.ts`, `tests/integration/daily-plan.test.ts`, `tests/e2e/plan.spec.ts`. Not covered: per-item time estimates are fixed | P2 | 2 d | — |
| PW-15 | Wider responsive + accessibility testing | COMPLETE (2026-12-21) | `tests/e2e/responsive.spec.ts` in three projects (360 px dark, Pixel 7, 1280 px): 20 pages, no sideways scroll, right navigation, no serious/critical axe violations (ADR-036). Fixed: light accent and warn colours below 4.5:1, focusable scrolling code blocks, an invalid ARIA label on the loading skeleton. Not covered: full suite at other widths, tablet width, screen-reader walkthrough | P2 | 1 d | — |
| PW-16 | Auth defence-in-depth + session revocation | COMPLETE (2026-12-21) | Done: `auth_session` rows, revocation, sign out other devices; `requireSession()` in all 85 query functions (ADR-031) | P2 | 1–1.5 d | — |
| PW-17 | Record usage on aborted streams | COMPLETE (2026-12-21) | Bug confirmed by a failing test, fixed: partial usage recorded from the last stream snapshot | P2 | 2–4 h | — |
| PW-18 | Repository-grounded tutor | COMPLETE (2026-12-21, mock-verified; live API check is PW-07) | "Ask the tutor" on a line selection pins `{owner, repo, sha, path, lines}` to the thread (`chat_thread.source`, migration 0009); the excerpt is re-read at the SHA every turn and sent as untrusted data; `[Lnn]` citations become permalinks only inside the excerpt, others are marked "not verified" (ADR-038). Unit `source.test.ts`, integration `github.test.ts`, E2E `explore.spec.ts` | P2 | 2–3 d | PW-07 |
| PW-19 | License attribution | COMPLETE (2026-12-21) | `repoLicense()` (GitHub licence detection at `?ref=<sha>`, cached per SHA; network or rate-limit errors degrade to "couldn't check") and `spdxFromHeader()` (first 10 lines); `LicenceNote` on directory, file and source-lesson views (ADR-037). Tests: `tests/unit/source.test.ts`, `tests/integration/github.test.ts`, `tests/e2e/explore.spec.ts`. Not covered: licences of files under a different licence than the repository without an SPDX tag; licence text in AI prompts | P2 | 0.5–1 d | — |
| PW-20 | Debugging assistant | COMPLETE (2026-12-21; AI part mock-verified, live check is PW-07) | `/debug`: deterministic decode of Cortex-M fault registers, kernel oops/BUG/WARNING and logs, each finding linked to a lesson section (checked by a unit test); optional structured AI analysis (`analyzeDump`, feature `debug_analysis`) with lesson slugs filtered to real lessons; nothing stored (ADR-039) | P2 | 3 d † | PW-07 |
| PW-21 | AI feedback on drills and exercises | COMPLETE (2026-12-21, mock-verified; live check is PW-07) | `drillFeedback()` scores a submitted attempt against the rubric and follow-up key points (unknown ids dropped, scores clamped 0–2), stored in `drill_attempt.ai_feedback` and shown as suggestions the learner can fill in and then save; `reviewCode()` reviews the latest exercise run (`exercise_submission.ai_review`, out-of-range lines dropped). Migration 0010; ADR-040 | P2 | 3 d | PW-07 |
| PW-22 | Repository registry + ingestion | PARTIAL (2026-12-21) | Done: saved repositories (`saved_repo`, `repo_file`, migration 0011) indexed at a pinned SHA from the recursive tree, find-by-name on the repository page, README opening prose without AI, list and remove on /explore (ADR-041). Remaining: multi-file source lessons (citations across files), search inside file contents | P3 | 2 d left | PW-19 |
| PW-23 | Code editor upgrade | COMPLETE (2026-12-23) | CodeMirror 6 (ADR-042) with C highlighting, line numbers, bracket matching, auto-indent, undo and a plain-text option. The E2E flake was the test, not the run: Playwright's `fill()` raced CodeMirror's selection and left the starter after the solution; the test now selects and inserts through the editor. Fixed in the app on the way: fast typing could be overwritten by an older render, edits back to the original text were not autosaved, and the status could stay on "Editing…". E2E `platform.spec.ts`. Not covered: a real on-screen keyboard, completion, inline error markers | P2 | 1–2 d | — |
| PW-24 | C++ support + C++ exercises | COMPLETE (2026-12-23) | g++ in the runner image, `exercise.language` (migration 0012), C++20 without exceptions or RTTI (ADR-043). Six exercises in `seed/exercises-cpp.ts`: `cpp-irq-guard`, `cpp-static-vector`, `cpp-typed-register-field`, `cpp-result-type`, `cpp-move-only-handle`, `cpp-delegate`. Integration `runner.test.ts`, E2E `platform.spec.ts`, C++ case in the CI container smoke test. Reaches the live site with PW-01 | P2 | 1 d + 2–3 d | — |
| PW-25 | More coding labs (ARM/Linux logic, concurrency) | PARTIAL | Only 22 labs; 0 for Linux, Interview | P2 | 5 d | — |
| PW-26 | Runner hardening | PARTIAL | Custom seccomp profile or gVisor; sanitizer mode | P3 | 1–2 d † | VPS support for gVisor (owner) |
| PW-27 | Linux kernel driver labs (QEMU) | NOT STARTED | Build and load modules in a QEMU guest; needs much more RAM/CPU per job | P3 | 10–15 d † | VPS capacity (4 GB RAM), design decision |
| PW-28 | Studio architecture diagrams | NOT STARTED | Diagram input (e.g. Mermaid text rendered client-side, or a simple box editor) stored with sessions | P2 | 3–5 d † | — |
| PW-29 | Semiconductor / bring-up Studio scenarios | PARTIAL | 0 silicon scenarios; add 2–3 (post-silicon bring-up, power sequencing, fuse/secure provisioning) | P2 | 2 d | — |
| PW-30 | Executable coding interview drills | PARTIAL | Run coding/DSA drills through the runner with tests | P2 | 2 d | PW-25 |
| PW-31 | Behavioural story bank (STAR) | PARTIAL | Store own stories, map to competencies, practise against prompts | P2 | 2 d | — |
| PW-32 | More Linux and GPU drills | PARTIAL | 3 each today; target 8 each | P2 | 3–4 d | — |
| PW-33 | Docs drift fix | COMPLETE (2026-12-21) | Track counts, Phase 9 caveat and production wording corrected | P2 | 1 h | — |
| PW-34 | Dev dependency upgrade (drizzle-kit/esbuild) | PARTIAL | 4 moderate dev-only advisories | P3 | 1 h | Upstream release |
| PW-35 | Stale branch cleanup | — | 4 merged/superseded remote branches | P3 | 10 min | Owner approval to delete |
| PW-36 | Configure or retire the CD workflow | PARTIAL | Never run | P3 | 0.5 h | Owner (SSH key — previously declined) |
| PW-37 | User profile | COMPLETE (2026-12-21) | Study profile in Settings: target role and daily time (with weekly hours), saved on the active plan (role change keeps progress; frozen depth order stays) or starting a plan. Tests: `tests/unit/daily-plan.test.ts`, `tests/integration/daily-plan.test.ts`, `tests/e2e/plan.spec.ts`. Not covered: display name/avatar (not needed for one user) | P3 | 1 d | — |

## Totals

| Priority | Items | Engineer effort (midpoint) |
|---|---|---|
| P0 | 1 | < 0.1 d (owner) |
| P1 | 10 | ~23 d (of which ~1 d owner actions) |
| P2 | 19 | ~41 d |
| P3 | 6 + PW-27 | ~7 d, plus 10–15 d for QEMU labs (PW-27) |
| **Total** | **37** | **~71 d (±30 %)**, plus optional ~12 d |
