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
 Phone (PWA, Chrome/Safari)
   │  HTTPS
   ▼
 Traefik (existing, network root_default, resolver mytlschallenge)
   │  http :3000
   ▼
 firmware-academy  (Next.js 16 standalone, Node 22)
   ├─ src/proxy.ts           optimistic session check → redirect /login
   ├─ Server Components      read DB via src/lib/db/queries
   ├─ Server Actions         mutations (progress, flashcards, quizzes)
   ├─ Route Handlers         /api/health, /api/chat (streamed tutor replies)
   └─ src/lib/ai/client.ts   Anthropic SDK  ──HTTPS──▶ api.anthropic.com
   │
   ▼  postgres://  (private compose network only)
 PostgreSQL 16  (volume: fa_pgdata)
```

## 3. Domain model

```
track 1─* module 1─* lesson 1─1 lesson_progress
                       │ 1─* quiz 1─* quiz_attempt
                       │ 1─* flashcard          (lesson_id nullable: free cards)
                       │ 1─* chat_thread 1─* chat_message
ai_usage          (every Anthropic call: feature, model, tokens, cost)
activity_day      (per-day XP / counts → streaks & heatmap)
login_attempt     (rate limiting)
```

- **Curriculum** (`track`, `module`, `lesson`) is seeded from `src/lib/db/seed/curriculum.ts`
  with stable slugs. Seeding is an idempotent upsert keyed by slug so it can re-run on deploy.
  Some lessons ship with hand-written markdown; the rest have objectives only and are
  **generated on demand** by Claude, then stored (`content_source = 'ai'`) so they are paid for
  once and readable offline.
- **Progress**: `lesson_progress.status` ∈ `not_started | in_progress | completed`.
- **Flashcards** use SM-2 (`ease`, `interval_days`, `repetitions`, `due_at`).
- **Quizzes** (`quiz.source` ∈ `seed | ai`): hand-written *lesson checks* seeded from
  `quizzes-content.ts` (versioned by content hash, see ADR-010) and AI-generated quizzes validated by
  zod. Questions are JSON; attempts store answers + score. An attempt ≥ `PASS_PERCENT` (80 %)
  completes the lesson. Missed questions can be turned into flashcards. In-progress answers are kept
  in `localStorage` (`fa-quiz-<id>`, cleared on submit and on sign-out).

## 4. Authentication (single user)

- `APP_PASSWORD_HASH` env var: `scrypt:N:r:p:saltB64:hashB64` produced by
  `npm run hash-password`. Verification uses `crypto.scrypt` + `timingSafeEqual`.
- On success: HS256 JWT (`jose`) `{ sub: "owner" }`, 30-day expiry, stored in cookie
  `fa_session` — `HttpOnly`, `Secure` (production), `SameSite=Lax`, `Path=/`.
- `src/proxy.ts` redirects requests without a valid token to `/login` (optimistic).
- `requireSession()` (Data Access Layer) re-verifies in every page, Server Action and Route
  Handler — the authoritative check.
- Brute-force protection: >5 failed attempts per IP in 15 min → login refused for that window
  (`login_attempt` table). Constant-time compare; generic error message.
- Rotating `SESSION_SECRET` invalidates all sessions.

## 5. AI subsystem

`src/lib/ai/`:

| File | Responsibility |
|---|---|
| `client.ts` | Single entry point. Builds the SDK client, checks budget, runs the call, records `ai_usage`. Switches to `mock.ts` when `AI_MOCK=1` or no API key. |
| `pricing.ts` | Per-model $/MTok table → cost of a usage block (pure, unit-tested). |
| `budget.ts` | Month-to-date spend vs `AI_MONTHLY_BUDGET_USD`; throws `BudgetExceededError`. |
| `prompts.ts` | System prompts + prompt builders (pure, unit-tested). |
| `schemas.ts` | zod schemas for structured outputs (lesson, quiz, flashcards, feedback). |
| `features/*.ts` | `generateLesson`, `generateQuiz`, `generateFlashcards`, `tutorStream`. |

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
- **Mock mode** returns deterministic content with zero network access — used by unit tests, E2E,
  and dev sessions without a key.

## 6. Frontend

- App Router, Server Components first. Client Components only for interactivity: chat box,
  quiz runner, flashcard reviewer, install prompt, SW registration.
- Route map:

| Route | Purpose |
|---|---|
| `/login` | Password form (public) |
| `/` | Dashboard: continue learning, streak, due cards, AI spend |
| `/tracks`, `/tracks/[track]` | Curriculum browser with progress |
| `/lessons/[lesson]` | Reader, mark complete, generate content, quiz, cards, ask tutor |
| `/lessons/[lesson]/quiz?q=<id>` | Quiz runner (default: lesson check, else newest AI quiz), results with per-question review |
| `/review` | Flashcard SRS session |
| `/tutor`, `/tutor/[thread]` | Free-form and lesson-scoped tutor chats |
| `/settings` | AI usage, budget, logout |
| `/offline` | Offline fallback page (precached) |
| `/api/health` | Liveness + DB check (for Docker healthcheck) |
| `/api/chat` | Streams a tutor reply |

- Tailwind v4, system font stack, dark mode via `prefers-color-scheme`, safe-area insets.
- Markdown via `react-markdown` + `remark-gfm` + `rehype-highlight` (no raw HTML → XSS-safe).

## 7. PWA

- `src/app/manifest.ts` (name, icons 192/512 + maskable, `display: standalone`, theme colors).
- `public/sw.js`: precaches the offline page and static icons; network-first for navigations
  with cache fallback (so visited lessons are readable offline); cache-first for
  `/_next/static/*`; never caches `/api/*` or POSTs. Versioned cache names; old caches purged on
  activate.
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
| Unit | Vitest | SRS, scoring, streaks, pricing, budget math, password hash, JWT, prompt builders, schemas, env parsing |
| Integration | Vitest + real Postgres | Queries, seed idempotency, progress, flashcard scheduling, rate limiting, AI usage recording (mock AI) |
| E2E | Playwright (Chromium, mobile viewport) | Login, browse, read, complete lesson, generate (mock) lesson, quiz, tutor chat, flashcard review, manifest/SW, logout |

CI (`.github/workflows/ci.yml`): Postgres service → `npm ci` → secret scan → lint → typecheck →
migrate → unit+integration → build → E2E. Artifacts: Playwright report on failure.

## 10. Deployment (prepared, not executed)

- Multi-stage `Dockerfile` → `node:22-alpine`, non-root user, `standalone` output, ~200 MB image.
- `deploy/docker-compose.prod.yml`: `app` + `db` services. `app` joins external network
  `root_default` with Traefik labels (`Host(\`learning.srv922449.hstgr.cloud\`)`,
  `entrypoints=websecure`, `tls.certresolver=mytlschallenge`). `db` is on an internal network
  only — never exposed. Memory limits: app 512 MB, db 512 MB.
- Migrations + seed run as a one-shot `migrate` service before `app` starts.
- Secrets supplied through a server-side `.env` file that never leaves the VPS.
- Backups: nightly `pg_dump` cron documented in `deploy/README.md`.
