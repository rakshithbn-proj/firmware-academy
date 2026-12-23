# Feature Completion Matrix

Audit date 2026-12-21, commit `ff5bda8`; statuses updated after each later batch (Phase 1 code batch,
same day). See [project-status-report.md](project-status-report.md) for
method and test evidence.

**Statuses.** COMPLETE = implemented and covered by a test that passed in this audit. PARTIAL =
implemented but incomplete or only partly tested. BROKEN = implemented but failing. NOT STARTED = not
implemented. BLOCKED = cannot proceed or be verified without a named dependency.
**Scoring.** COMPLETE 1 · PARTIAL 0.5 · others 0. "Mock-verified" means tested with `AI_MOCK=1` only.

## Core platform — 7.5 / 8 = 94 % (75 % at audit; +search page, PW-12; +study profile, PW-37; +responsive/a11y, PW-15)

| Feature | Status | Evidence / gap |
|---|---|---|
| Dashboard | COMPLETE | `src/app/(app)/page.tsx`: next lesson, streak, due cards, weak topics, 7-day chart, AI spend. E2E `learning.spec.ts`. |
| Navigation | COMPLETE | `bottom-nav.tsx` (5 tabs + More), desktop sidebar. Exercised by every E2E spec. |
| Mobile responsiveness | COMPLETE | Mobile-first layout, safe-area insets, 44 px targets. `responsive.spec.ts` (PW-15, ADR-036) checks 20 pages at 360 px (dark), Pixel 7 and 1280 px: no sideways scroll, bottom tabs vs sidebar, no serious/critical axe violations. The rest of the suite runs at Pixel 7 only; no tablet width; no screen-reader walkthrough. |
| Authentication | COMPLETE | scrypt + HS256 JWT cookie naming a server-side session row (revocable; sign out other devices), proxy + `requireSession()` in every query, IP rate limit. Unit, integration (`sessions.test.ts`) and E2E tests. TD-04/05 fixed (PW-16). |
| User profile | PARTIAL | Study profile in Settings (PW-37): target role and daily study time (shown as weekly hours), editing the active plan in place or starting one. No display name, avatar or other preferences: a single-user app does not need them. Integration `daily-plan.test.ts`, E2E `plan.spec.ts`. |
| Course catalogue | COMPLETE | `/tracks`, `/tracks/[track]`, `/coverage` (complete vs planned). E2E. |
| Lesson viewer | COMPLETE | Markdown + highlighting, objectives, notes, bookmarks, reading tracker, check. E2E. |
| Search and discovery | COMPLETE | `/search` (PW-12): local BM25 over every lesson section (`learning/search.ts`), no AI call; hits link to the section anchor, AI-written lessons are labelled. Reached from the Learn header, More and the desktop sidebar. Plus recommendations, revision queue, coverage page. Unit `search.test.ts`, E2E `search.spec.ts`. Not covered: notes, cards and source files are not indexed. |

## Learning engine — 11.5 / 12 = 96 % (88 % at audit; +offline sync, PW-13; +daily plan, PW-14)

| Feature | Status | Evidence / gap |
|---|---|---|
| Lessons and learning objectives | COMPLETE | 136 hand-written lessons (all of them, since PW-08); objectives per lesson in `seed/curriculum/*.ts`. `tests/unit/curriculum.test.ts`. |
| MCQs | COMPLETE | 136 checks, 722 questions; shuffled per attempt; pass ≥ 80 % completes. E2E `quiz.spec.ts`. |
| Answer explanations | COMPLETE | Every question has an explanation (enforced by unit test); shown in review. |
| Coding exercises | COMPLETE | 43 exercises (37 C, 6 C++20). At least two per technical track, eight for Embedded Linux (PW-25, then eight driver and protocol labs), enforced by `tests/unit/exercise-bank.test.ts`. The Interview track practises through drills. |
| Progress persistence | COMPLETE | `lesson_progress`, `quiz_attempt`, XP, activity days. Integration + E2E. |
| Exact resume position | COMPLETE | `/api/reading` stores scroll anchor; E2E "a lesson reopens exactly where reading stopped". |
| Notes and bookmarks | COMPLETE | Lesson + general notes, anchored bookmarks, history. E2E `platform.spec.ts`. |
| Confidence tracking | COMPLETE | Confidence required per quiz answer and per drill; feeds weak topics/readiness. E2E + unit. |
| Weak-topic identification | COMPLETE | `recommend.ts` `weakTopics` (quiz scores weighted by confidence). Unit tests. |
| Spaced repetition | COMPLETE | SM-2 flashcards, due badge, missed questions → deck. Unit + E2E. |
| Daily learning plan | COMPLETE | "Today" list on the dashboard and `/plan` (PW-14, ADR-034): due cards, then items left from earlier weeks, then this week's share over the days left, within a daily budget (15 min–2 h, stored on the plan). Unit `daily-plan.test.ts`, integration `daily-plan.test.ts`, E2E `plan.spec.ts`. Estimates per item kind are fixed, not learned from your pace. |
| Offline learning and synchronization | COMPLETE | Read downloaded tracks offline (E2E). Lesson-check attempts, completion and new notes made offline are queued on the device and replayed exactly once to `/api/sync` (ADR-033; unit, integration and E2E). Deleting notes, flashcard reviews, drills and Studio still need a connection. |

## AI capabilities — 4 / 7 = 57 % (50 % at audit; +PW-20 debugging assistant)

| Feature | Status | Evidence / gap |
|---|---|---|
| AI tutor | PARTIAL | Streamed, persisted threads, lesson context, offline BM25 fallback (E2E). Live API path never exercised. |
| Contextual explanations | PARTIAL | Tutor receives the lesson; AI lesson/quiz/flashcard generation for outlines. Mock-verified only. |
| Repository-grounded responses | PARTIAL | Source lessons and tutor threads (PW-18, ADR-038) are grounded in one pinned excerpt (≤ 200 lines) at a commit SHA; line citations are linked only when inside it. Built and tested in mock mode only: stays PARTIAL until the live smoke test (PW-07). One excerpt per thread, no multi-file context (PW-22). |
| Debugging assistance | PARTIAL | `/debug` (PW-20, ADR-039): a deterministic decoder for Cortex-M fault registers (CFSR/HFSR bits, valid MMFAR/BFAR, EXC_RETURN, Thumb bit), Linux oops/BUG/WARNING reports (fault address, faulting function, taint, call trace) and plain logs, linked to lesson sections; works with AI off. Optional AI causes and next steps, lesson slugs filtered to real lessons. Unit `crash-decode.test.ts`, E2E `debug.spec.ts` and `ai-off.spec.ts`. The AI part is mock-verified only (PW-07); no symbol resolution (no ELF upload), nothing stored. |
| Interview simulations | PARTIAL | Timed drills, follow-ups, mock loops. Scores are the learner's own; optional AI rubric feedback suggests scores (PW-21). No live AI interviewer that asks its own follow-ups. |
| AI assessment and feedback | PARTIAL | AI rubric review for Design Studio, AI rubric feedback for drill attempts (suggested scores the learner can apply; their own saved scores count) and AI review of the latest exercise run (line references outside the code dropped) (PW-21, ADR-040). Unit `ai-feedback-prompts.test.ts`, integration `ai-feedback.test.ts`, E2E `interview.spec.ts`, `platform.spec.ts`, `ai-off.spec.ts`. All mock-verified only: stays PARTIAL until the live smoke test (PW-07). |
| API failure handling | COMPLETE | Error mapping, refusal handling, budget gate, AI-off mode, offline fallback mid-stream. Integration + AI-off E2E. |

## GitHub integration — 6.5 / 7 = 93 % (57 % at audit; +licence attribution, PW-19; +registry, content search and multi-file lessons, PW-22)

| Feature | Status | Evidence / gap |
|---|---|---|
| Repository registration | COMPLETE | Open any public repo by URL; 5 curated repos (FreeRTOS, Zephyr, Linux, MCUboot, CMSIS 6); saved repositories are listed on `/explore`, can be re-indexed at the latest commit and removed (PW-22, ADR-041). E2E `explore.spec.ts`. |
| Repository ingestion | COMPLETE | Saved repositories (PW-22, ADR-041): every file path at a pinned commit is indexed from one recursive-tree call (capped at 20 000, truncation shown), searchable by name; the README's opening prose is extracted without AI. Unit `source.test.ts`, integration `github.test.ts`, E2E `explore.spec.ts`. Search inside files, folder by folder: up to 80 files are downloaded per search and kept, and the page says how many were covered (ADR-049). There is deliberately no AI summary. |
| README and source exploration | COMPLETE | Directory tree, file view, line selection. Integration test against a fake GitHub; E2E `explore.spec.ts`. |
| Commit pinning | COMPLETE | Every view resolves to a 40-char SHA; permalinks use it. Unit + integration. |
| Source citations | COMPLETE | `validateCitations` rejects out-of-range citations. Unit tests. |
| License attribution | COMPLETE | Repository licence at the pinned SHA (GitHub licence detection, `?ref=<sha>`, cached per SHA) and the file's own `SPDX-License-Identifier` tag, shown on directory, file and source-lesson views (PW-19, ADR-037). Unit `source.test.ts`, integration `github.test.ts`, E2E `explore.spec.ts`. Facts as reported, not legal advice. |
| AI-generated lessons from repositories | PARTIAL | Up to four excerpts from different files of one commit, each citation checked against its own file (PW-22, ADR-049); manual lessons when AI is off (E2E). Mock-verified only: stays PARTIAL until the live smoke test (PW-07). |

## Coding labs — 6.5 / 7 = 93 % (64 % at audit; +editor, PW-23; +C++, PW-24; +syscall allowlist, PW-26)

| Feature | Status | Evidence / gap |
|---|---|---|
| Code editor (Monaco requested) | COMPLETE | CodeMirror 6 instead of Monaco, which does not support mobile browsers (PW-23, ADR-042); plain-text fallback. E2E `platform.spec.ts`. |
| C/C++ exercises | COMPLETE | 37 C and 6 C++20 exercises. C++: RAII, fixed-capacity container, typed registers, result type, move-only handle, delegate (PW-24, ADR-043). Integration `runner.test.ts`, E2E `platform.spec.ts`. |
| Compiler integration | PARTIAL | gcc `-std=c11` and g++ `-std=c++20 -fno-exceptions -fno-rtti`, both `-O1 -Wall -Wextra`; optional ASan/UBSan run (PW-26); no ARM cross-compiler. |
| Sandboxed execution | COMPLETE | Separate container, no network, read-only FS, caps dropped, non-root. CI smoke test (fork refused, no network, malloc limit, timeout). |
| Execution limits | COMPLETE | prlimit CPU/memory/file/process + wall-clock timeouts, output cap, one job at a time. Integration tests. |
| Test case evaluation | COMPLETE | PASS/FAIL harness per exercise; every solution passes, every starter fails (integration test, real gcc and g++). |
| Security isolation | COMPLETE | Container hardening plus a per-program seccomp allowlist (PW-26, ADR-045), proven by the CI container smoke test. The kernel is still shared (no gVisor), and gcc itself runs under Docker's default profile. Fine for one user. |

## System Design Studio — 7.5 / 8 = 94 %

| Feature | Status | Evidence / gap |
|---|---|---|
| Architecture exercises | COMPLETE | 16 hand-written scenarios with givens, sections, key points. E2E `studio.spec.ts`. |
| Automotive scenarios | COMPLETE | 3 (zonal gateway, EV BMS, ADAS perception ECU). |
| Avionics scenarios | COMPLETE | 3 (eVTOL FCC, emergency autoland, FMS). |
| GPU and semiconductor scenarios | COMPLETE | 2 GPU (power management, firmware scheduler) and 3 semiconductor (post-silicon bring-up, power sequencing, fuse and key provisioning) (PW-29). |
| Timed interviews | COMPLETE | 5/15/45/60-minute sessions, timer, autosave. E2E. |
| Architecture diagrams | COMPLETE | Typed as text (`A -> B: label`), drawn live, saved with the session, shown in the review and sent with the AI review (PW-28, ADR-046). No drag-and-drop editing. Unit `diagram.test.ts`, integration, E2E `studio.spec.ts` with axe. |
| Evaluation rubrics | COMPLETE | Per-section rubric, self-assessment 0–2. Unit + E2E. |
| Design feedback | PARTIAL | Key points shown after submit (works offline); AI review mock-verified only. |

## Interview preparation — 8 / 8 = 100 % (75 % at audit; +PW-30, +PW-31, +PW-32)

67 drills across 12 categories, at least five in each (37 at audit; +6 PW-11, +2 PW-30, +2 PW-31, +20 PW-32); mock loops; readiness per role.

| Feature | Status | Evidence / gap |
|---|---|---|
| Coding interviews | COMPLETE | 10 drills (coding 5, DSA 5). The 7 whose answer is code run in the runner against hidden tests; the result counts for half of the main score and failing code can't pass (PW-30, ADR-047). The other 3 are code review and design comparison, answered in words. Integration `runner.test.ts`, `interview.test.ts`; E2E `interview.spec.ts`. |
| Embedded systems interviews | COMPLETE | Architecture, RT scheduling, multithreading, memory-debugging drills (20) + interview lessons. |
| Linux and driver interviews | COMPLETE | 8 drills, foundation to senior (PW-32): probe, threaded IRQ, DMA ring, blocking read, first-touch faults, missing root filesystem after a BSP update, faulty ACPI tables, RCU review. Unit `readiness.test.ts`. Answered in words; hands-on driver labs still need QEMU (PW-27). |
| GPU architecture interviews | COMPLETE | 8 drills, foundation to staff (PW-32): coalescing, occupancy, hang recovery, roofline, ring submission review, power and clock faults, scheduler firmware, TLB invalidation. Unit `readiness.test.ts`. |
| Debugging interviews | COMPLETE | 11 drills (debugging + memory-debugging) + scenario lesson. |
| System design interviews | COMPLETE | 5 drills + 16 Studio scenarios + 2 lessons. |
| Behavioural and leadership | COMPLETE | 5 drills, 2 lessons and a personal story bank: STAR parts, competency coverage, writing hints, timed practice against 24 questions with a six-point self-rating (PW-31, ADR-048). Unit `stories.test.ts`, integration, E2E `stories.spec.ts`. |
| Readiness scoring | COMPLETE | `readiness.ts` per role, evidence-weighted. Unit (244 lines), integration, E2E. Inputs are self-scores, and measured test results for the runnable drills. |

## Infrastructure and deployment — 6.5 / 10 = 65 % (55 % before the redeploy, PW-01)

| Feature | Status | Evidence / gap |
|---|---|---|
| Docker Compose + Traefik routing | COMPLETE | `deploy/docker-compose.prod.yml`; rehearsed in CI with Traefik v3; live routing works. |
| HTTPS | COMPLETE | Live TLS + HSTS. Certificate issuer/expiry not independently verifiable from this sandbox. |
| Container health | PARTIAL | `/api/health` 200 proves app + DB. Runner and container states: BLOCKED (no VPS access). |
| Server RAM and disk | BLOCKED | Owner has declined SSH; needs owner to run `free -h`, `df -h`, `docker stats`. |
| Deployed = latest `main` | COMPLETE | On 2026-12-23 `/api/version` reported `b917452` (PR #35), then the head of `main`. Later merges need the installer again; `deploy.sh` refuses a mismatched release (PW-02). |
| Database backup strategy | PARTIAL | Pre-deploy `pg_dump` (0600) in `deploy.sh`; nightly cron and off-server copy are unconfirmed owner actions. |
| Recovery procedure | PARTIAL | Runbook + restore rehearsed in CI; never rehearsed on production. |
| Logging and error monitoring | PARTIAL | Structured JSON error lines via `instrumentation.ts` + optional rate-limited webhook (unit tests); `/api/version`; backup `Uptime` workflow (health + drift). The 5-minute external monitor is an owner action (PW-04, HANDOFF §9). |
| CI | COMPLETE | `verify` (secrets, coverage, lint, types, migrations-in-sync, tests, build, E2E) + `docker` (images, runner smoke, deploy + installer rehearsal). Green. |
| CD | PARTIAL | Manual deploy workflow exists but has never run (secrets presumably unset); deploys are manual via `install.sh`. |

## Testing and security — 11 / 12 = 92 % (88 % at audit; +viewport and axe tests, PW-15)

| Check | Status | Evidence |
|---|---|---|
| TypeScript | COMPLETE | `tsc --noEmit` clean |
| Linting | COMPLETE | ESLint clean |
| Unit tests | COMPLETE | part of 222 passing |
| Integration tests | COMPLETE | part of 222 passing, real Postgres 16 |
| End-to-end | COMPLETE | 36/36 |
| Production build | COMPLETE | `next build` OK |
| Database tests | COMPLETE | seed, migrations, queries |
| API tests | PARTIAL | Route handlers covered via E2E/integration; no direct error-path tests for `/api/chat`, `/api/reading` |
| Authentication tests | COMPLETE | unit + integration + E2E |
| Mobile responsiveness tests | COMPLETE | 3 Playwright projects for the page sweep (360 px dark, Pixel 7, 1280 px) with axe WCAG 2.1 A/AA; full suite at Pixel 7 |
| PWA functionality | COMPLETE | manifest, SW, offline download E2E |
| Security checks | PARTIAL | Secret scan + header tests; CodeQL workflow and Dependabot config added; repository settings (branch protection, alerts, secret scanning) are owner actions (PW-05) |
