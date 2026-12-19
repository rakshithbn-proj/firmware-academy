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
| 8 — Learning engine | ✅ | Hand-written lesson checks (MCQ + explanations) for every written lesson; pass ≥ 80 % completes the lesson; per-question answer review; missed questions → flashcards; quiz resumes after reload; best scores on lesson + track pages; 2 new hand-written lessons. |

## Test status (local, 2026-12-19)

| Suite | Result |
|---|---|
| Secret scan (tracked files + full git history grep) | ✅ pass |
| ESLint / TypeScript | ✅ clean |
| Unit (Vitest) | ✅ 53 tests |
| Integration (Vitest + Postgres 16) | ✅ 25 tests |
| E2E (Playwright, Pixel 7 viewport, AI mock) | ✅ 14 tests |
| `next build` + `build:migrate` bundle (migrate + seed against test DB) | ✅ |
| Docker image build + container smoke test | ✅ migrate → seed → serve, `/api/health` ok, runs as non-root |

## Owner actions needed

1. **Anthropic API key** (when ready) — goes only into the server-side `deploy/app.env`, never into git.
2. **Deployment approval** — `deploy/README.md` is ready; nothing has touched the VPS.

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

## Next up (backlog)

- More hand-written lessons + lesson checks (Toolchain module next), so more of the curriculum works
  with zero AI spend.
- Code exercises (predict-the-output / fix-the-bug) graded without AI; diagrams in lessons.
- Weak-topic recommendations on the dashboard from quiz misses and card lapses.
- Web push reminders for due cards (needs VAPID keys → owner decision).
- Build the image in CI and publish to GHCR (needs owner approval for package publishing).
- Progress export/import.
