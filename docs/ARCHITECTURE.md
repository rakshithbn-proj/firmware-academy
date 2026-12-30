# Firmware Academy — Technical Architecture

## 1. Goals and constraints

| Goal / constraint | Consequence |
|---|---|
| Single user (the owner) | No user table, no sign-up. One password, one session cookie. |
| Mobile-first, used from a phone | Bottom tab bar, large tap targets, installable PWA, offline lesson reading. |
| AI-assisted learning | Anthropic API for tutor chat, lesson generation, quizzes, flashcards, answer feedback. |
| Paid API, private budget | Every call metered, hard monthly cap, mock mode for dev/tests. |
| Public GitHub repo | Zero secrets in git; secret scan in CI; all config via env. |
| 4 GB VPS shared with other services | Next.js `standalone` output, one Node process (~150–250 MB), Postgres container capped. |
| Developed from a phone in ephemeral cloud containers | One idempotent setup script, CI on GitHub Actions as the source of truth. |

## 2. System overview

```
 Phone / desktop (PWA, Chrome/Safari)
   │  HTTPS
   ▼
 Traefik (existing, network root_default, resolver mytlschallenge)
   │  http :3000
   ▼
 app  (Next.js 16 standalone, Node 22, non-root)
   ├─ src/proxy.ts           optimistic session check → redirect /login
   ├─ Server Components      read DB via src/lib/db/queries
   ├─ Server Actions         mutations (progress, quizzes, cards, notes, studio, exercises, explorer)
   ├─ Route Handlers         /api/health, /api/chat (streamed tutor), /api/reading (resume position)
   ├─ src/lib/ai/client.ts   Anthropic SDK ──HTTPS──▶ api.anthropic.com   (live | mock | off)
   └─ src/lib/github/        GitHub REST + raw ──HTTPS──▶ api.github.com, raw.githubusercontent.com
   │                     │
   │ postgres://          │ http://runner:8080 (bearer RUNNER_TOKEN)
   │ (network internal)   │ (network sandbox, internal-only: no internet)
   ▼                     ▼
 db: PostgreSQL 16      runner: gcc/g++, Node, read-only root, tmpfs /work, cap_drop ALL,
 (volume fa_pgdata)     uid 65534, 64 pids, 256 MB, 0.5 CPU (docs/EXECUTION.md)
```

## 3. Domain model

```
track 1─* module 1─* lesson 1─1 lesson_progress   (status, reading position for exact resume)
                       │ 1─* quiz 1─* quiz_attempt
                       │ 1─* flashcard             (lesson_id nullable: free cards)
                       │ 1─* chat_thread 1─* chat_message
                       │ 1─* note, bookmark, lesson_view (history)
                       │ 1─* exercise 1─* exercise_submission, 1─1 exercise_draft
design_session    (studio: scenario, duration, answers, diagram text, self scores, AI review)
source_file       (cached GitHub file at a pinned commit)  1─* source_lesson (citations → lines)
ai_usage          (every Anthropic call: feature, model, tokens, cost)
activity_day      (per-day XP / counts → streaks & chart)
login_attempt     (rate limiting)
auth_session      (server-side sessions: sign-out and "sign out other devices" revoke them, ADR-031)
owner_credential  (one row: password set by a reset, recovery code hash, ADR-056)
```

- **Curriculum** (`track`, `module`, `lesson`) is seeded from `src/lib/db/seed/curriculum.ts`
  (10 tracks, 51 modules, 136 lessons as of 2026-12-21; `docs/CURRICULUM.md` has the live count) with stable slugs. Seeding is an idempotent upsert keyed by
  slug so it re-runs on every deploy. Hand-written lesson text lives in `content/lessons/<slug>.md`;
  lessons without a file are outlines (summary + objectives) and, with AI live, can be
  **generated on demand** and stored (`content_source = 'ai'`, labelled *AI-written*).
  `npm run coverage` derives `docs/CURRICULUM.md` (Complete / Partial / Planned) from the seed;
  CI fails if it is stale (ADR-012).
- **Progress**: `lesson_progress.status` ∈ `not_started | in_progress | completed`.
- **Flashcards** use SM-2 (`ease`, `interval_days`, `repetitions`, `due_at`).
- **Quizzes** (`quiz.source` ∈ `seed | ai`): hand-written *lesson checks* seeded from
  `quizzes-content.ts` (versioned by content hash, see ADR-010) and AI-generated quizzes validated by
  zod. Questions are JSON; attempts store answers + score. An attempt ≥ `PASS_PERCENT` (80 %)
  completes the lesson. Missed questions can be turned into flashcards. In-progress answers are kept
  in `localStorage` (`fa-quiz-<id>`, cleared on submit and on sign-out; unsaved Design Studio text does the same in `fa-studio-<id>`, and exercise code in `fa-exercise-<slug>`).

## 4. Authentication (single user)

- `APP_PASSWORD_HASH` env var: `scrypt:N:r:p:saltB64:hashB64` produced by
  `npm run hash-password`. Verification uses `crypto.scrypt` + `timingSafeEqual`.
- On success: a row in `auth_session` (random 256-bit id, user agent, expiry) and an HS256 JWT
  (`jose`) `{ sub: "owner", jti: <session id> }`, 30-day expiry, stored in cookie `fa_session` —
  `HttpOnly`, `Secure` (production), `SameSite=Lax`, `Path=/`.
- `src/proxy.ts` redirects requests without a correctly signed token to `/login` (optimistic; it
  cannot see revocations). `/login` itself is always reachable and forwards live sessions to `/`.
- `requireSession()` (Data Access Layer) checks the signature **and** that the session row is live
  (not revoked, not expired). Every exported query in `src/lib/db/queries/**` calls it first, as do
  the `(app)` layout, Server Actions and Route Handlers (PW-16, ADR-031). Memoised per request.
- Sign-out revokes the row (a copied cookie stops working); Settings lists signed-in devices and can
  sign out all others.
- Brute-force protection: 5 failed attempts per IP in 15 min → login refused for that window
  (`login_attempt` table; an attempt counts as failed until its password proves right, ADR-062). Constant-time compare; generic error message.
- Password reset (ADR-056): Settings creates a one-time recovery code (needs the current password); `/login?reset=1`
  exchanges it for a new password, stored as a hash in `owner_credential`, and signs out every device. Changing
  `APP_PASSWORD_HASH` overrides that row.
- Rotating `SESSION_SECRET` invalidates all sessions.

## 5. AI subsystem

`src/lib/ai/`:

| File | Responsibility |
|---|---|
| `client.ts` | Single entry point. `aiMode()` → `live` (key set), `mock` (`AI_MOCK=1`) or `off` (neither). Checks budget, runs the call, records `ai_usage`; throws `AiOffError` when off (before any budget check). |
| `pricing.ts` | Per-model $/MTok table → cost of a usage block (pure, unit-tested). |
| `budget.ts` | Month-to-date spend vs `AI_MONTHLY_BUDGET_USD`; throws `BudgetExceededError`. |
| `prompts.ts` | System prompts + prompt builders (pure, unit-tested). |
| `schemas.ts` | zod schemas for structured outputs (lesson, quiz, flashcards, design review, source lesson). |
| `features.ts` | `generateLesson`, `generateQuiz`, `generateFlashcards`, `reviewDesign`, `explainSource`, tutor stream. |
| `mock.ts` | Deterministic responses for every feature (tests, E2E). |

Model & request conventions:

- Model from `ANTHROPIC_MODEL`, default `claude-opus-5-5`. Thinking is adaptive (the model's
  default); depth controlled per feature by `output_config.effort`
  (tutor `medium`, lesson generation `high`, quiz/flashcards `medium`).
- Structured outputs via `client.beta.messages.parse` + `betaZodOutputFormat` → typed, validated
  JSON; no hand-parsing.
- Tutor chat streams via `client.beta.messages.stream`; the route handler pipes text deltas to the
  browser as a plain-text stream and persists the final message + usage.
- Server-side refusal fallbacks enabled: beta `server-side-fallback-2026-07-01`,
  `fallbacks: "default"`. `stop_reason === "refusal"` is surfaced as a friendly message.
- Stable system prompts are marked with `cache_control` so repeated tutor turns hit the prompt
  cache.
- Budget: before each call, month-to-date cost is checked; after each call the exact usage is
  priced and stored. The dashboard shows spend vs. budget.
- **Mock mode** returns deterministic content with zero network access — used by unit tests and E2E.
- **Off mode** (no key, no mock): AI buttons render disabled with an explanation; the tutor answers
  from lesson text via BM25 search (`src/lib/learning/search.ts`) and says it is not AI (ADR-013).
- AI output that cites source code is validated against the cached file: citations outside the file
  or with mismatched ranges are dropped before saving (ADR-016).

## 6. Frontend

- App Router, Server Components first. Client Components only for interactivity: chat box,
  quiz runner, flashcard reviewer, install prompt, SW registration.
- Route map:

| Route | Purpose |
|---|---|
| `/login` | Password form (public) |
| `/` | Dashboard: resume exactly where you stopped, streak, due cards, revision and weak topics |
| `/tracks`, `/tracks/[track]` | Curriculum browser with progress; download a track for offline |
| `/lessons/[lesson]` | Reader (restores scroll position), complete, quiz, notes, bookmark, cards, ask tutor |
| `/lessons/[lesson]/quiz?q=<id>` | Quiz runner (lesson check or AI quiz), per-question review |
| `/practice` | Flashcards, revision queue, weak topics, studio and exercises entry points |
| `/review` | Flashcard SRS session |
| `/interview/stories`, `/interview/stories/[story]`, `/interview/stories/practice` | Story bank: own STAR stories, competency coverage, timed practice |
| `/studio`, `/studio/[session]` | System Design Studio: timed session, autosave, key points, self-assessment, AI review |
| `/exercises`, `/exercises/[slug]` | C and C++ exercises run in the isolated runner; hints, solution, drafts |
| `/explore`, `/explore/[owner]/[repo]` | GitHub explorer pinned to a commit; select lines; search inside a saved repository's files (`?grep=`); `?x=path:a-b` carries lines chosen for a lesson |
| `/explore/new`, `/explore/lessons/[id]` | Source-grounded lesson (manual or AI) from up to four excerpts, with verified citations |
| `/library` | Notes, bookmarks, history |
| `/downloads` | Offline downloads (per track) |
| `/coverage` | Curriculum coverage matrix |
| `/tutor`, `/tutor/[thread]` | Tutor chats (offline search answers when AI is off) |
| `/more`, `/settings` | Secondary navigation; AI mode, usage, budget, logout; `/api/export` downloads the learner's data as JSON (ADR-050) |
| `/offline` | Offline fallback page (precached), lists downloaded tracks |
| `/api/health` | Liveness + DB check |
| `/api/chat` | Streams a tutor reply |
| `/api/reading` | Saves the reading position (zod-validated) |

- Layout: bottom tab bar on phones; sidebar navigation from the `lg` breakpoint on desktop.
- Tailwind v4, system font stack, dark mode via `prefers-color-scheme`, safe-area insets.
- Markdown via `react-markdown` + `remark-gfm` + `rehype-highlight` (no raw HTML → XSS-safe).

## 7. PWA and offline

- `src/app/manifest.ts` (name, icons 192/512 + maskable, `display: standalone`, theme colors).
- `public/sw.js`: precaches the offline page and its static assets; network-first for navigations
  with cache fallback; cache-first for `/_next/static/*`; never caches `/api/*` or POSTs. Versioned
  cache names; old caches purged on activate, except the downloads cache.
- **Downloads** (`src/lib/offline.ts`): "Download track" fetches every lesson page of a track with
  the session cookie and stores the HTML plus its `/_next/static` assets in the `fa-downloads-v1`
  Cache API cache; an index in `localStorage` drives the Downloads page and the offline page.
  Sign-out clears all offline data (ADR-017).
- **Offline changes** (ADR-033): lesson-check attempts, completion toggles and new notes made
  without a connection go into an outbox in `localStorage` (`src/lib/outbox.ts`) and are replayed to
  `POST /api/sync` (`src/app/api/sync/route.ts`) on load, on reconnect and on returning to the
  foreground. Each entry carries a client id that `client_mutation` records in the same transaction
  as the change (`applySyncEntry`, `inTransaction` in `src/lib/db/client.ts`), so replays are no-ops.
- Registered from a small client component in production only.

## 8. Security

- Secrets only from env (`src/lib/env.ts` validates with zod and fails fast).
- Security headers in `next.config.ts`: CSP, `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options: DENY`, `Permissions-Policy`, HSTS (production).
- Server Actions are same-origin protected by Next.js; every action re-checks the session.
- Model output rendered as markdown without HTML; zod-validated structured output.
- `scripts/check-secrets.mjs` scans tracked files for key patterns; runs in CI.
- `robots.txt` disallows all; `noindex` metadata.

## 9. Testing strategy

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest | SRS, scoring, streaks, recommendations, design rubric/timer, coverage, offline helpers, source-citation validation, pricing, budget, password hash, JWT, prompts, schemas, env parsing, content lint (every lesson has a check, no H1, valid questions) |
| Integration | Vitest + real Postgres | Queries, seed idempotency, progress, library, studio, exercises against the real runner (every solution passes, every starter fails), GitHub client against a fake GitHub, rate limiting, AI usage (mock) |
| E2E | Playwright (Pixel 7 viewport + a second server with AI off) | Login, learning loop, quizzes, flashcards, tutor, studio, exercises, explorer, notes/bookmarks/history, exact resume, offline downloads, coverage, AI-off behaviour, logout |
| Container | CI docker job | Image builds, runner smoke test with production hardening, prod compose validation, deploy.sh first deploy / update + backup / broken release rolls back |

CI (`.github/workflows/ci.yml`): verify job (Postgres service → secret scan → coverage check → lint
→ typecheck → migrate → unit + integration → build → E2E) and docker job (shellcheck, images, runner
sandbox smoke test, deploy rehearsal).
## 10. Deployment

- Multi-stage `Dockerfile` → `node:22-alpine`, non-root user, `standalone` output. The entrypoint runs
  `migrate.mjs` (migrations + idempotent seed) before the server starts.
- `runner/Dockerfile`: Ubuntu + gcc/g++ + Node, no npm dependencies, runs as uid 65534.
- `deploy/docker-compose.prod.yml` (compose project `firmware-academy`): `app` joins the external
  `root_default` network with Traefik labels (`Host(\`learning.srv922449.hstgr.cloud\`)`,
  `entrypoints=websecure`, `tls.certresolver=mytlschallenge`); `db` only on `internal`; `runner` only
  on `sandbox` (internal-only). Memory limits: app 512 MB, db 384 MB, runner 256 MB.
- `deploy/deploy.sh`: preflight → pre-deploy `pg_dump` → build → health gate → automatic rollback
  (ADR-019). `.github/workflows/deploy.yml` runs it over SSH after CI passes on `main`, or on demand (ADR-055).
- Secrets live in `deploy/app.env` on the server only (chmod 600, enforced).
- Backups: pre-deploy dumps plus a nightly `pg_dump` cron (`deploy/README.md`).
