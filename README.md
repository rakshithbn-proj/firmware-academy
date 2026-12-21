# Firmware Academy

A private, single-user, mobile-first learning platform for senior firmware and embedded-systems
engineering. It installs as a PWA and works on a phone first and a desktop second, with
hand-written lessons, lesson checks, flashcards, a system design studio, sandboxed C exercises, a
GitHub source explorer and an AI tutor (Anthropic API) that is optional.

- **Stack:** Next.js 16 · TypeScript · Tailwind CSS v4 · PostgreSQL 16 · Drizzle ORM · PWA · Anthropic API
- **Docs:** [Architecture](docs/ARCHITECTURE.md) · [Curriculum coverage](docs/CURRICULUM.md) ·
  [Code execution](docs/EXECUTION.md) · [Progress](docs/PROGRESS.md) · [Decisions](docs/DECISIONS.md) ·
  [Deployment](deploy/README.md)
- **Contributor/agent guide:** [CLAUDE.md](CLAUDE.md)

## What you can do

- **Learn**: 10 tracks, 51 modules, 136 lessons:
  - Advanced Embedded C/C++
  - ARM and SoC Architecture
  - Embedded Linux and Device Drivers
  - GPU and Semiconductor Firmware
  - Debugging and Performance Engineering
  - Real-Time, Safety and System Architecture
  - Engineering Mathematics and Systems Coding
  - Automotive System Design
  - Avionics System Design
  - Senior Engineering Interview Preparation

  **129 lessons are complete** (hand-written text plus a hand-written lesson check), including the
  whole Advanced Embedded C/C++, GPU and Semiconductor Firmware, Automotive, Avionics and Interview
  Preparation tracks. The other 7 are outlines (summary and objectives). With an API key, Claude can
  write a planned lesson on demand; that text is labelled *AI-written* and is not counted as
  complete. See the [lesson coverage matrix](docs/CURRICULUM.md) and the
  [concept coverage matrix](docs/curriculum-coverage-matrix.md) (83 interview concepts: 60 covered,
  18 partial, 5 gaps). Both are generated from the content and checked in CI.
- **Check yourself**: every complete lesson has a multiple-choice lesson check with an explanation
  for every answer. Question and choice order are shuffled on every attempt, and each answer needs a
  confidence rating (guess / unsure / sure), so confident mistakes stand out. Scoring 80 % or more
  completes the lesson, and quizzes resume after a reload. With AI on, any lesson can also get a
  fresh AI quiz.
- **Remember**: one tap sends a missed question to a spaced-repetition (SM-2) flashcard deck.
  There is also a revision queue (lessons due for review) and a weak-topics list built from quiz
  results.
- **Rehearse interviews**: 37 interview drills in 12 categories, at five levels from Foundation to
  Staff. They cover coding, DSA, memory debugging, Linux drivers, multithreading, architecture, GPU,
  real-time scheduling, system design, safety reviews, debugging and behavioural questions. A
  timed attempt hides two random follow-up questions until you submit the main answer. You then
  score yourself against a rubric and a model answer. Mock interview loops run four drills in a row.
  Readiness is scored per target role (GPU firmware, Linux/BSP, SoC firmware, safety-critical,
  robotics), and memorised repeats cannot inflate it. See the
  [readiness framework](docs/interview-readiness-framework.md).
- **Follow a plan**: a 90-day, 13-week plan for a chosen role starts with a diagnostic week, orders
  the depth blocks by your weakest areas, and ends with three weeks of simulations. See the
  [roadmap](docs/90-day-learning-roadmap.md).
- **Practise design**: the System Design Studio runs timed 5, 15, 45 or 60-minute sessions on
  13 hand-written scenarios, including autoland, a flight management system, fly-by-wire, an EV
  battery management system, an ADAS ECU, GPU firmware scheduling and robot compute. Autosave and a
  timer are built in. After you submit, you get reference key points and a self-assessment rubric,
  plus an AI review when AI is on.
- **Write code**: 16 C exercises, compiled and run against tests in an isolated runner container
  (no network, read-only root, resource limits) on desktop or phone. Hints and reference solutions
  are included.
- **Read real source**: open a public GitHub repository (curated list: FreeRTOS, Zephyr, Linux,
  MCUboot, CMSIS). It is pinned to a commit. Select lines and turn them into a lesson, written by
  you or by Claude. Citations are checked against the fetched file and shown verbatim with
  permalinks.
- **Keep your place**: the app resumes at the exact lesson and scroll position. Notes, bookmarks
  and reading history are built in.
- **Use it offline**: download a whole track for offline reading. The service worker serves
  downloaded pages and an offline page that lists them.
- **Ask**: a streaming AI tutor that knows which lesson you're on. Without an API key, the tutor
  answers by searching the lesson text and says so.
- **Track progress**: completion per lesson and track, best quiz scores, XP, daily streak and a
  7-day chart.

## Quick start (cloud container or Ubuntu with PostgreSQL 16)

```bash
bash scripts/dev-setup.sh   # deps, Postgres, .env.local with throwaway secrets, migrate, seed
npm run dev                 # http://localhost:3000 (dev password is printed by the script)
```

AI modes: with `ANTHROPIC_API_KEY` set, AI is **live** (budgeted by `AI_MONTHLY_BUDGET_USD`).
`AI_MOCK=1` gives deterministic fake responses, used by all tests. With no key and no mock, AI is
**off** and every non-AI feature still works.

The coding exercises need the runner: `node runner/server.mjs` locally (needs `gcc` and `prlimit`),
or the `runner` container in production. See [docs/EXECUTION.md](docs/EXECUTION.md).

## Development

| Command | Purpose |
|---|---|
| `npm run verify` | secret scan, coverage check, lint, typecheck, unit + integration tests, production build |
| `npm run test:e2e` | Playwright (Pixel 7 + an AI-off server) against the test database, with a local runner and fake GitHub |
| `npm run coverage` | regenerate `docs/CURRICULUM.md` after changing content (`-- --check` is what CI runs) |
| `npm run db:generate` | create a migration after editing `src/lib/db/schema.ts` |
| `npm run db:seed` | refresh curriculum, lessons, lesson checks and exercises (idempotent) |

**Adding content:**

| Content | Where it lives | How to add it |
|---|---|---|
| Curriculum outline | `src/lib/db/seed/curriculum.ts` | Tracks, modules and lessons with summaries and objectives. |
| Lesson text | `content/lessons/<slug>.md` | Markdown, no H1. A file makes its lesson hand-written. |
| Lesson checks | `src/lib/db/seed/quizzes/<track>.ts` | Keyed by lesson slug. Write the correct answer in any position; the seed shuffles choices deterministically. |
| Coding exercises | `src/lib/db/seed/exercises-content.ts` | Starter, tests, hints and solution. CI checks that every solution passes and every starter fails. |
| Design scenarios | `src/lib/learning/design-scenarios.ts` | Chosen by interview value; they span at least seven tracks. |
| Interview drills | `src/lib/learning/drill-bank-1.ts`, `drill-bank-2.ts` | Prompt, rubric (critical items), follow-ups and model answer. |
| Concept map | `src/lib/learning/concept-map.ts` | Interview concepts per area; `npm run coverage` builds the concept matrix. |

Unit tests reject malformed questions, and they reject hand-written lessons that have no check.

## Deployment

One command in the VPS terminal installs or updates the app behind the existing Traefik:

```bash
curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/install.sh | sudo bash
```

It asks for your app password, generates every other secret on the server and runs
`deploy/deploy.sh`. That script runs preflight checks, takes a pre-deploy database backup, gates on
health and rolls back automatically. There is also a manual GitHub Actions workflow. See
[deploy/README.md](deploy/README.md).

## Security

This repository is public. It contains no credentials. All secrets are supplied through
environment variables on the server (`.env.example`, `deploy/app.env.example`), and
`npm run check:secrets` runs before every commit and in CI.
