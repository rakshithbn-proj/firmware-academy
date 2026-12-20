# Implementation Plan

Each phase ends with: `npm run verify` green, docs/PROGRESS.md updated, commit + push.

## Phase 0 — Foundation
- Inspect repo (empty at start), scaffold Next.js 16 + TS + Tailwind v4.
- CLAUDE.md, ARCHITECTURE.md, this plan, PROGRESS.md, DECISIONS.md.
- Tooling: Vitest, Playwright, Drizzle Kit, scripts, `.env.example`, secret scan.
- `scripts/dev-setup.sh` for ephemeral cloud containers.
- GitHub Actions CI.
- **Exit:** lint/typecheck/test/build pass locally and in CI.

## Phase 1 — Data layer
- `src/lib/env.ts` (zod), Drizzle schema for all tables, first migration.
- Curriculum seed (tracks → modules → lessons; several hand-written lessons).
- `/api/health` with DB ping.
- **Exit:** integration tests prove migration + idempotent seed.

## Phase 2 — Authentication
- scrypt password hashing + `hash-password` script.
- JWT session cookie, `requireSession()` DAL, `src/proxy.ts`.
- Login page + action, rate limiting, logout.
- **Exit:** unit tests (hash, token), integration (rate limit), E2E login/logout.

## Phase 3 — Learning experience
- App shell: header, bottom tab bar, safe areas, dark mode.
- Dashboard, tracks list, track detail, lesson reader (markdown), mark in-progress/complete.
- Activity/XP + streak calculation.
- **Exit:** E2E: browse → read → complete; streak updates.

## Phase 4 — AI features
- AI client wrapper with mock mode, pricing, budget guard, usage recording.
- Lesson generation (structured output) for lessons without content.
- Tutor chat (streaming route handler, threads, lesson context).
- Quiz generation + runner + scoring.
- Settings page: month-to-date spend vs budget.
- **Exit:** unit tests for pricing/budget/prompts; integration for usage recording; E2E with mock.

## Phase 5 — Practice
- SM-2 scheduler, flashcards from lessons (AI) + manual add.
- Review session UI (show → grade Again/Hard/Good/Easy).
- Dashboard "due today".
- **Exit:** unit tests for SM-2; E2E review flow.

## Phase 6 — PWA
- Manifest, generated icons (192/512/maskable/apple), service worker, offline page,
  SW registration, install hint.
- **Exit:** E2E asserts manifest + SW registration; Lighthouse-style checks manual later.

## Phase 7 — Production packaging (no deployment)
- Dockerfile (standalone), `.dockerignore`, compose file with Traefik labels, migrate service,
  healthchecks, memory limits, backup notes, deploy runbook.
- Docker build verified in CI (build only, no push).
- **Exit:** image builds; runbook reviewed. Deployment awaits owner approval.

## Later (backlog)
- Web push reminders for due cards (needs VAPID keys → owner decision).
- Code exercises with an in-browser C simulator.
- Export/import of progress (JSON).
- Image/diagram support in lessons.

## Phase 9 — Final directive (done, see PROGRESS.md)
- 9A seven tracks + coverage matrix · 9B AI off mode · 9C library + exact resume · 9D System Design
  Studio · 9E coding exercises + isolated runner · 9F offline downloads · 9G GitHub explorer ·
  9H content · 9I deploy tooling (deploy.sh, CI rehearsal, manual workflow).
- **Exit:** all suites green in CI; PR merged; deployment pending owner-controlled VPS access.
