# Remaining Development Roadmap

Audit date 2026-12-21, commit `ff5bda8`. Task IDs refer to
[pending-work-register.md](pending-work-register.md); effort assumptions are stated there (engineer-days,
±30 %). Phases are ordered by priority; Phases 3 and 4/5 can overlap because they touch different code.

| Phase | Theme | Effort | Gate to start |
|---|---|---|---|
| 1 | Critical defects and production stability | ~4 d | Owner review of this audit |
| 2 | Core learning functionality | ~7 d | Phase 1 PW-01 done |
| 3 | Curriculum completion and quality | ~20 d | none (content-only; can start in parallel with 2) |
| 4 | AI tutor and GitHub intelligence | ~14 d | PW-07 (live AI verified) |
| 5 | Coding labs and debugging | ~12 d (+12 d optional QEMU) | none |
| 6 | System Design Studio and interview readiness | ~14 d | Phase 4 PW-21 for AI scoring |
| | **Total** | **~71 d** (+12 d optional) | |

---

## Phase 1 — Critical defects and production stability (~4 days)

**Deliverables:** production running current `main`, verifiably; monitoring; proven backups; repository
guarded.

| Task | ID | Effort | Who |
|---|---|---|---|
| Redeploy `main` with the installer; verify `/interview`, `/plan`, 10 tracks after login | PW-01 | 15 min + 30 min | Owner, then Claude verifies from outside |
| Add `GIT_SHA` build arg → `/api/version`; `deploy.sh` and installer assert it | PW-02 | 2–3 h | Claude |
| Nightly backup cron, off-server copy, one restore drill into a scratch DB | PW-03 | 0.5 d | Owner (Claude writes the exact commands) |
| Uptime monitor on `/api/health` + structured server error logging | PW-04 | 0.5–1 d | Claude + owner account |
| Branch protection (require `verify` + `docker`), Dependabot, secret scanning, CodeQL | PW-05 | 1–2 h | Owner settings; Claude adds CodeQL workflow |
| Server RAM/disk/container snapshot | PW-06 | 15 min | Owner |
| Live AI smoke test of all six features with a capped key | PW-07 | 2 h | Owner key; Claude runs a script |
| Auth defence-in-depth (`requireSession` in DAL) + revocable sessions | PW-16 | 1–1.5 d | Claude |
| Record usage on aborted streams | PW-17 | 2–4 h | Claude |
| Fix docs drift; delete stale branches | PW-33, PW-35 | 1 h | Claude (branch deletion with owner approval) |

**Dependencies:** owner availability for VPS, GitHub settings and API key.

**Acceptance criteria**
- `curl /api/version` returns the SHA of `origin/main`; `deploy.sh` fails if they differ.
- An external monitor alerts the owner within 5 minutes of `/api/health` failing.
- A backup from the last 24 h exists off the server and was restored successfully once (row counts match).
- Pushing directly to `main` is rejected; PRs need green CI.
- Each AI feature produced one valid live response; spend recorded in `ai_usage`.
- Every page/query path calls `requireSession()` (test asserts a query without a session throws).

---

## Phase 2 — Core learning functionality (~7 days)

**Deliverables:** search, offline progress that syncs, a real daily plan, broader UI testing.

| Task | ID | Effort |
|---|---|---|
| Search page over lessons/sections (reuse BM25) | PW-12 | 0.5–1 d |
| Offline outbox: quiz answers, completion, notes → replay on reconnect | PW-13 | 2–3 d |
| Daily plan: today's items from the 90-day plan + due cards within a time budget | PW-14 | 2 d |
| Minimal profile: target role, weekly hours (feeds the daily plan) | PW-37 | 1 d |
| Desktop + small-phone Playwright projects, axe accessibility scan | PW-15 | 1 d |

**Dependencies:** none beyond Phase 1 deploy.

**Acceptance criteria**
- Searching "dma_map_single" returns `linux-dma-api` first; E2E covers it.
- E2E: go offline, pass a quiz, reconnect → attempt and completion appear server-side exactly once.
- Dashboard shows a "Today" list that fits the configured time budget and adapts after missed days.
- E2E suite passes at 360 px, Pixel 7 and 1280 px; axe reports no serious/critical violations.

---

## Phase 3 — Curriculum completion and quality (~20 days)

**Deliverables:** 136 / 136 lessons; no shallow lessons; every lesson referenced; practice for every track.

| Task | ID | Effort |
|---|---|---|
| Write 7 outline lessons with 5–6 question checks (GIC, RCU, UEFI/ACPI, co-debugging/trace first) | PW-08 | 7 d |
| Expand the 14 shallow lessons | PW-09 | 7 d |
| References section with primary sources for the 100 unreferenced lessons (Automotive first) | PW-10 | 3–4 d |
| Drills/exercises for MISRA, DO-254, SOTIF, UDS, CAN, AUTOSAR | PW-11 | 3 d |

**Dependencies:** none (content-only). Concept map (`concept-map.ts`) and `npm run coverage` updated per lesson.

**Acceptance criteria**
- `docs/CURRICULUM.md`: 136 / 136 complete; concept matrix has 0 ❌ except items needing new
  infrastructure (kernel labs, GPU execution).
- No lesson under 900 words without a recorded justification.
- Unit test: every lesson file has a `## References` section with ≥ 2 entries.
- Every track has ≥ 30 % of lessons linked to an exercise or drill.

---

## Phase 4 — AI tutor and GitHub intelligence (~14 days)

**Deliverables:** a tutor that can cite repository code and diagnose failures; AI scoring; licence-correct
source use.

| Task | ID | Effort |
|---|---|---|
| Repository-grounded tutor threads (attach excerpts, cite with validated permalinks) | PW-18 | 2–3 d |
| Licence attribution at the pinned SHA | PW-19 | 0.5–1 d |
| Debugging assistant (HardFault dump, kernel oops, logs) | PW-20 | 3 d |
| AI rubric scoring for drills; AI code review for exercise submissions | PW-21 | 3 d |
| Repository registry and ingestion (index, README summary, multi-file lessons) | PW-22 | 4–5 d |

**Dependencies:** PW-07 (live API verified); budget headroom (`AI_MONTHLY_BUDGET_USD`).

**Acceptance criteria**
- Mock-mode tests for every new feature; one live run each recorded in `ai_usage`.
- Tutor answers about a pinned file include ≥ 1 citation that passes `validateCitations`.
- Every source view and source lesson shows the SPDX licence or "no licence found".
- AI drill scores land within ±1 rubric point of the self-score on a fixture set; refusals/budget errors
  degrade to self-scoring.

---

## Phase 5 — Coding labs and debugging (~12 days, +12 optional)

**Deliverables:** a proper editor, C++ labs, more labs per track, stronger isolation.

| Task | ID | Effort |
|---|---|---|
| Monaco (or CodeMirror 6 if Monaco is too heavy on mobile — decide and record an ADR) | PW-23 | 1–2 d |
| g++ in the runner + 5 C++ exercises | PW-24 | 3–4 d |
| 10 more labs: driver logic (ring buffers, state machines, DMA descriptors), concurrency, debugging-a-bug labs | PW-25 | 5 d |
| Custom seccomp profile / gVisor evaluation; sanitizer run mode | PW-26 | 1–2 d |
| *Optional:* QEMU-based kernel module labs | PW-27 | 10–15 d |

**Dependencies:** VPS capacity for PW-27 (4 GB RAM shared with other services — likely insufficient; needs
owner decision).

**Acceptance criteria**
- Editor has syntax highlighting and works with the on-screen keyboard on Pixel 7 (E2E).
- Runner integration test: every C++ solution passes, every starter fails.
- Every technical track has ≥ 2 labs; the Linux track ≥ 3.
- Runner smoke test in CI additionally proves blocked syscalls under the new profile.

---

## Phase 6 — System Design Studio and interview readiness (~14 days)

**Deliverables:** diagrams in design sessions; silicon scenarios; executable coding drills; behavioural
preparation.

| Task | ID | Effort |
|---|---|---|
| Architecture diagram input stored with Studio sessions | PW-28 | 3–5 d |
| 2–3 semiconductor / bring-up scenarios | PW-29 | 2 d |
| Coding/DSA drills runnable in the runner with tests | PW-30 | 2 d |
| Behavioural STAR story bank mapped to competencies | PW-31 | 2 d |
| Linux and GPU drills 3 → 8 each | PW-32 | 3–4 d |

**Dependencies:** PW-21 (AI scoring) for automated design and drill feedback; PW-25 for runnable drills.

**Acceptance criteria**
- A Studio session can include a diagram that survives reload and appears in the AI review prompt.
- Readiness per role uses executed coding results where available, not only self-scores.
- Each interview category has ≥ 5 drills; the concept matrix shows 0 partials caused by "no applied drill".

---

## Recommended next milestone

**M1 — "Production current and observable"** = Phase 1. It is small (~4 days), mostly unblocks the
owner's daily use (the live site is missing ~80 % of the written lessons), and makes every later release
verifiable. Phase 3's seven missing lessons are the next best use of time.
