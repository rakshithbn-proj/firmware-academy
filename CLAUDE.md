# Firmware Academy — Project Guide for Claude

Private, **single-user**, mobile-first AI learning platform for firmware / embedded-systems
engineering. The owner manages development from a phone via Claude Code on the web, so every
workflow must run inside a fresh cloud container with no local machine.

@AGENTS.md

## Hard rules

1. **This repository is PUBLIC.** Never commit credentials, API keys, password hashes, session
   secrets, private keys, `.env*` files (except `.env.example`), database dumps, or production
   data. Only placeholder values belong in examples. Before every commit run
   `npm run check:secrets` (also enforced in CI).
2. **Do not touch production infrastructure** (the Hostinger VPS, its Docker/Traefik stack, DNS)
   unless the owner explicitly approves that specific action in the current conversation.
   **Merging into `main` deploys to production** once CI passes (ADR-055), so merge only when the owner asks.
   Deployment files live in `deploy/` and are documentation/config only.
3. Ask the owner only for real permission, security, billing, or irreversible production
   decisions. Otherwise decide, document the decision in `docs/DECISIONS.md`, and proceed.
4. AI calls cost money. Every Anthropic call goes through `src/lib/ai/client.ts`, which records
   usage and enforces the monthly budget (`AI_MONTHLY_BUDGET_USD`). Tests and E2E always run with
   `AI_MOCK=1` — never against the real API.
5. Keep `docs/PROGRESS.md` updated at the end of each phase / work session.

## Stack

- Next.js 16 (App Router, `src/`), React 19, TypeScript (strict)
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`)
- PostgreSQL 16 + Drizzle ORM (`postgres` driver), migrations in `drizzle/`
- Anthropic TypeScript SDK (`@anthropic-ai/sdk`), default model `claude-opus-5-5`
- PWA: `src/app/manifest.ts` + hand-written `public/sw.js`
- Tests: Vitest (unit + DB integration, config `vitest.config.mts`), Playwright 1.63 (E2E, Chromium,
  Pixel 7 viewport; runs against the **test** database, reset + seeded in global setup)

Next.js 16 differs from older versions: `middleware.ts` is now **`src/proxy.ts`**; `params`,
`searchParams`, `cookies()`, `headers()` are async. Read `node_modules/next/dist/docs/` before
using an unfamiliar API. `cacheComponents` is intentionally **off** (see DECISIONS.md, ADR-003).

## Layout

```
src/app/            routes (App Router). (app)/ = authenticated shell, (play)/ = full-screen lesson player, login/ = public
src/app/api/        route handlers (health, AI streaming)
src/components/     UI components (server by default; "use client" only when needed)
src/lib/            server logic
  env.ts            zod-validated environment (import this, never process.env directly)
  db/               drizzle client, schema, queries
  auth/             password hashing, session JWT, rate limiting, DAL (requireSession)
  ai/               Anthropic client wrapper, mock, prompts, pricing, budget
  learning/         SRS (SM-2), streaks, quiz scoring, recommendations, design studio, coverage — pure
  github/           source explorer: pure validators (source.ts) + server-only client (client.ts)
  play/             interactive lesson scripts (typed data) for /lessons/<slug>/play, pure
  offline.ts        client-side offline downloads (Cache API)
content/lessons/    hand-written lesson markdown, one file per lesson slug (no H1)
runner/             isolated C runner (own Dockerfile, Node built-ins only) — see docs/EXECUTION.md
src/proxy.ts        optimistic auth redirect (real check happens in the DAL)
drizzle/            generated SQL migrations (commit these)
scripts/            dev-setup, seed, migrate, hash-password, secret scan
tests/unit/         vitest unit tests (no DB)
tests/integration/  vitest tests against a real Postgres (DATABASE_URL)
tests/e2e/          playwright specs (run against `next start` with AI_MOCK=1)
deploy/             docker-compose.prod.yml, deploy.sh (preflight/backup/rollback), runbook
docs/               ARCHITECTURE, IMPLEMENTATION_PLAN, PROGRESS, DECISIONS
```

## Starting a cloud session

```bash
bash scripts/dev-setup.sh     # idempotent: npm ci, start Postgres, create DB, migrate, seed, .env.local
npm run dev                   # http://localhost:3000  (dev password: see .env.local, generated locally)
```

The owner's personal cloud environment **`firmware-academy`** has a setup script that runs
`scripts/dev-setup.sh` when a container is built (deps, Postgres role/DBs, `.env.local`, migrate,
seed) and then stops Postgres. The session-start hook runs `scripts/dev-setup.sh` again — on a
prepared container it only starts Postgres and re-applies migrations/seed (a few seconds). The
setup script lives in the environment settings, not in this repo; keep it a thin wrapper around
`dev-setup.sh` and change behaviour there.

`dev-setup.sh` writes a throwaway `.env.local` (git-ignored) with a random session secret, a
random dev password (printed once) and `AI_MOCK=1` unless `ANTHROPIC_API_KEY` is present.

## Hooks and skills

- **Session start** (`.claude/hooks/session-start.sh`, cloud only): runs `dev-setup.sh`. Run it yourself only if the hook reports a failure.
- **Before every commit** (`.githooks/pre-commit`, turned on by `dev-setup.sh`): secret scan. Never bypass it with `--no-verify`.
- **Before finishing** (`.claude/hooks/stop-check.sh`): lint and typecheck, when code changed since the last check.

Skills in `.claude/skills/`: `ponytail` (use for every code change), `frontend-design` (new or reshaped screens), `socratic-tutor`
(only when the owner asks to be taught or quizzed), `parallel-batch`, `cold-read` (**required** before a PR that adds or changes an interactive lesson: no
`lost` screens, ADR-061), and the website skills below. All except `parallel-batch` and `cold-read` are unmodified
third-party copies (ADR-052, ADR-054, ADR-057, ADR-059): review the diff before updating one, and don't edit them here.

Website skills, mainly for **new sites**. In this app `frontend-design` stays the default; use these here only when the owner names them:

| Skill | Use it for |
|---|---|
| `hallmark` | Designing a new site or page. `audit <path>` reports, `redesign <path>` rebuilds |
| `astryx` | A new React app or dashboard on Meta's Astryx components. Don't run `astryx init` or add its packages in this repo |
| `hairline-create`, `hairline-adopt` | An interactive isometric line figure, from an idea or from an SVG |
| `unslop` | A last pass on an existing screen that looks AI-generated |
| `design-taste-frontend` | Taste Skill: art direction for a new site or dashboard. Needs Node 22+ and Chrome |
| `impeccable` | `/impeccable audit`, `critique`, `polish` and more on a screen. Its launcher downloads a program on first use (ADR-057). Don't run `hooks on` here |
| `react-bits` | Finding and adding animated React Bits components. Review the code and its new dependencies first |
| `gsap-*` (8 skills) | Writing GSAP animations. In this app, `gsap` is used only by the lesson player (ADR-060) |
| `animaxxing`, `gsap-nextjs` | Ready-made GSAP effects, and running them safely in Next.js. Also for the interactive lessons. Single effects only, never the "full treatment" (ADR-059) |
| `21st` MCP server (`.mcp.json`) | Finding ready-made React/Tailwind components. Review the code before using it |

The browser checks in `hallmark` and `hairline-create` need `CHROME_PATH="$PWD/scripts/chromium-root.sh"`; Hallmark also needs `npm i --no-save puppeteer-core`.

**This file wins over any skill.** In particular: Ponytail's "one small test" doesn't replace the tests, docs and ADRs required here, and
`frontend-design` works inside the app's existing design (mobile-first, system light and dark mode, 44px tap targets).

## Commands

| Command | Purpose |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit + integration (integration needs DATABASE_URL) |
| `npm run test:unit` | Unit tests only (no DB) |
| `npm run test:e2e` | Build + Playwright E2E (needs DB; uses AI_MOCK=1) |
| `npm run db:generate` | Generate a migration after editing `src/lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Seed/refresh the curriculum (idempotent upsert) |
| `npm run hash-password` | Produce `APP_PASSWORD_HASH` for an env file |
| `npm run check:secrets` | Scan tracked files for secrets |
| `npm run coverage` | Regenerate `docs/CURRICULUM.md` after content changes (CI runs `-- --check`) |
| `npm run build:migrate` | Bundle migrations + seed into `dist/migrate.mjs` (used by the Docker image) |
| `npm run verify` | secrets + coverage check + lint + typecheck + unit + integration + build (run before pushing) |

## Conventions

- Server Components by default; data access only in `src/lib/**` server modules marked
  `import "server-only"`. Every Server Action and Route Handler calls `requireSession()` itself
  (proxy.ts is only an optimistic redirect).
- Validate all external input (forms, route params, AI JSON) with zod.
- Pure domain logic (SRS, scoring, pricing, streaks) lives in `src/lib/learning` / `src/lib/ai`
  with unit tests; keep it free of Next/DB imports.
- Mobile-first: design at 375px wide first; bottom tab navigation; tap targets ≥ 44px;
  respect `env(safe-area-inset-*)`; dark mode via `prefers-color-scheme`.
- Markdown is rendered with `react-markdown` (no raw HTML) — never use `dangerouslySetInnerHTML`
  with model output.
- Schema change → edit `schema.ts` → `npm run db:generate` → commit the SQL in `drizzle/`.
- Content: never present outlines or AI text as complete; "Complete" = hand-written lesson + check.
  Interactive lessons (`src/lib/play/`): show an idea working before asking about it, and pass a cold read before the PR.
  Add a lesson as `content/lessons/<slug>.md` plus a check in `src/lib/db/seed/quizzes/<track>.ts`.
- Commit messages: imperative, prefixed by phase/area, e.g. `feat(ai): stream tutor replies`.

## Git workflow

- Work on the session's assigned `claude/*` branch; open a PR into `main`. CI (GitHub Actions)
  must be green before merge. Never force-push `main`.
- Run `npm run verify` (and `npm run test:e2e` for UI changes) before pushing.
- Docker in the cloud sandbox: Docker Hub may rate-limit; build with
  `docker build --build-arg NODE_IMAGE=mirror.gcr.io/library/node:22-alpine --network host .`

## Production target (deploys by itself after a merge into `main`)

Ubuntu VPS, 4 GB RAM, existing Docker Compose + Traefik. Traefik network `root_default`,
cert resolver `mytlschallenge`, host `learning.srv922449.hstgr.cloud`. See `deploy/README.md`.
