# Firmware Academy

A private, single-user, mobile-first AI learning platform for firmware and embedded-systems
engineering. Installable as a PWA; lessons, quizzes, spaced-repetition flashcards and an AI
tutor powered by the Anthropic API.

- **Stack:** Next.js 16 · TypeScript · Tailwind CSS v4 · PostgreSQL 16 · Drizzle ORM · PWA · Anthropic API
- **Docs:** [Architecture](docs/ARCHITECTURE.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) ·
  [Progress](docs/PROGRESS.md) · [Decisions](docs/DECISIONS.md) · [Deployment](deploy/README.md)
- **Contributor/agent guide:** [CLAUDE.md](CLAUDE.md)

## What you can do

- **Learn** — 5 tracks / 11 modules / 31 lessons (Embedded C, MCU fundamentals, peripherals and
  protocols, RTOS, firmware design). 6 lessons are hand-written; the rest are written by Claude
  the first time you open them and saved.
- **Check yourself** — every hand-written lesson has a 6-question *lesson check* (multiple choice,
  with an explanation for every answer). Any lesson can also get a fresh AI quiz. Scoring 80 %+
  completes the lesson; unfinished quizzes resume after a reload.
- **Remember** — missed questions go to a spaced-repetition (SM-2) flashcard deck with one tap;
  Claude can also make cards from a lesson.
- **Ask** — a streaming AI tutor that knows which lesson you're on.
- **Track progress** — completion per lesson/track, best quiz scores, XP, daily streak, 7-day chart.
- **Use it like an app** — installable PWA, bottom tab navigation, dark mode, offline page.

## Quick start (cloud container or Ubuntu with PostgreSQL 16)

```bash
bash scripts/dev-setup.sh   # deps, Postgres, .env.local with throwaway secrets, migrate, seed
npm run dev                 # http://localhost:3000 — dev password is printed by the script
```

Without an `ANTHROPIC_API_KEY` the app runs in **AI mock mode** (deterministic fake responses,
no cost).

## Development

| Command | Purpose |
|---|---|
| `npm run verify` | secret scan, lint, typecheck, unit + integration tests, production build |
| `npm run test:e2e` | Playwright on a Pixel 7 viewport against the test database (AI mocked) |
| `npm run db:generate` | create a migration after editing `src/lib/db/schema.ts` |
| `npm run db:seed` | refresh curriculum, hand-written lessons and lesson checks (idempotent) |

**Adding content:** lesson text lives in `src/lib/db/seed/lessons-content.ts` (wired up in
`curriculum.ts`), lesson-check questions in `src/lib/db/seed/quizzes-content.ts` keyed by lesson
slug. Write the correct answer in any position (the seed shuffles choices deterministically);
unit tests reject malformed questions and hand-written lessons without a quiz.

## Security

This repository is public. It contains no credentials; all secrets are supplied through
environment variables on the server. See `.env.example` for the variable list.
