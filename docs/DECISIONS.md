# Architecture Decision Records

Short records of decisions made without needing owner approval. Newest last.

## ADR-001 — Single-user password auth, no auth library
**Context:** One user; no sign-up; public repo. **Decision:** scrypt-hashed password in env +
`jose` HS256 JWT cookie; DB-backed login rate limit. **Why:** fewer dependencies and moving parts
than NextAuth/Auth.js for a single account; nothing secret in the repo.

## ADR-002 — `postgres` (postgres.js) driver with Drizzle
Small, fast, no native build step; works in the standalone Docker image.

## ADR-003 — `cacheComponents` disabled
Every page reads the session and per-user data, so nothing is statically prerenderable. Cache
Components would require Suspense boundaries / `use cache: private` everywhere for no benefit
on a single-user app. Traditional dynamic rendering (cookies() ⇒ dynamic) is simpler and
supported (`guides/caching-without-cache-components`). Revisit if public pages appear.

## ADR-004 — Default model `claude-opus-5-5`, configurable
`ANTHROPIC_MODEL` env override. Effort set per feature to control cost/latency. Refusal fallbacks
enabled server-side (`fallbacks: "default"`).

## ADR-005 — Hard monthly AI budget
`AI_MONTHLY_BUDGET_USD` (default 20). Calls are refused once month-to-date spend reaches it.
Protects against runaway cost from bugs or loops.

## ADR-006 — Hand-written service worker
A ~100-line `public/sw.js` instead of a PWA plugin: plugins lag Next.js majors (Next 16 uses
Turbopack by default) and the caching needs are simple.

## ADR-007 — AI mock mode
`AI_MOCK=1` (or a missing key) swaps the SDK for deterministic fakes so tests, CI and dev
sessions never spend money or need a secret.

## ADR-008 — Branching
`main` is protected by CI. Claude works on `claude/*` branches and opens PRs; the owner merges
from the phone (or asks Claude to, when they approve).

## ADR-009 — Playwright pinned to 1.63.0
Matches the Chromium build pre-installed in the Claude Code cloud container, so E2E runs there
without downloading browsers. CI installs the matching browser with `npx playwright install`.

## ADR-010 — Hand-written lesson checks, versioned by content hash
Every hand-written lesson ships with a seeded multiple-choice quiz so the core learn → check →
review loop works with zero AI spend (and in mock mode). Quizzes are stored like AI quizzes, with
`source = 'seed'` and a `seed_hash`. Re-seeding inserts a new row only when the questions change, so
existing attempts keep pointing at the exact questions they answered. Choices are shuffled
deterministically (hash of the question text) so authors can list the right answer first without
every answer landing on "A".

## ADR-011 — Passing a quiz completes the lesson
Completion should mean "understood", not "scrolled". A quiz attempt scoring ≥ 80 % marks the lesson
completed (XP awarded once). Manual "mark complete without a quiz" stays available for lessons where
a quiz doesn't fit. In-progress quiz state lives in `localStorage`, not the database: it is
disposable, per-device, and avoids a write per tap on a phone connection.

