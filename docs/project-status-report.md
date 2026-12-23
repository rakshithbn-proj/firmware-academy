# Firmware Academy — Project Status Report

Audit date: **2026-12-21**. Audited commit: **`ff5bda8`** (`main`, PR #14). Auditor: Claude Code (cloud
session), read-only audit plus documentation; no features were built and no production system was changed.

Companion reports:
[feature-completion-matrix.md](feature-completion-matrix.md) ·
[curriculum-status-report.md](curriculum-status-report.md) ·
[pending-work-register.md](pending-work-register.md) ·
[technical-debt-register.md](technical-debt-register.md) ·
[remaining-development-roadmap.md](remaining-development-roadmap.md)

## 1. Method and evidence rules

- Every claim below comes from code read in this session, a command run in this session, or a read-only
  HTTP request to production. Earlier progress reports were treated as claims to check, not as evidence.
- A feature is **COMPLETE** only if it is implemented **and** exercised by a test that ran green in this
  session. Mock-mode AI tests prove the plumbing, not the live Anthropic integration.
- Production was inspected only from outside (HTTPS requests, no login). The owner has declined SSH
  access, so server RAM, disk, container state, cron jobs and backups could not be inspected: those
  items are marked **BLOCKED**, not assumed.

## 2. Headline findings

1. **Production is running an old build.** The stylesheet served by
   `https://learning.srv922449.hstgr.cloud` lacks rules added in PR #6 (`.prose td code`) and PR #13
   (`min-h-72`, `lg:grid-cols-3`, …), while every other chunk name matches a fresh build of `main`. The live
   site was therefore built from a commit **no later than `2a1147e` (PR #5)**. Consequences: the live
   site has roughly 25 complete lessons, not 129; no `/interview` or `/plan`; none of tracks 5–7. The fix
   is an owner action (re-run the installer); it is not something Claude may do (CLAUDE.md rule 2).
2. **The codebase is healthy.** Secret scan, coverage check, ESLint, TypeScript, 198 unit + integration
   tests, `next build` and 35 Playwright E2E tests all passed in this session (results in §6). CI on
   `main` is green; there are no open PRs.
3. **The curriculum is large and mostly real, with known weak spots.** 10 tracks, 51 modules,
   136 lessons, of which **129 are hand-written** with hand-written checks (680 MCQs with explanations);
   7 are outlines. Only 29 of 129 lessons have a References section, 14 lessons flagged as shallow by the
   previous audit are still short, and only 71 of 129 lessons have any linked practice (exercise or drill).
4. **AI features have never been verified against the real API** in any environment visible to this
   audit. All AI tests run in mock mode (by design: CLAUDE.md rule 4). Whether production has an API key
   is unknown.
5. **Practical depth is the weakest area.** 16 single-function C exercises in a `<textarea>` editor;
   no Monaco, no C++, no Linux driver labs, no diagrams in the Design Studio, interview drills are
   self-scored.
6. **Operational gaps:** no version endpoint (you cannot tell which commit is live without the CSS trick
   above), no uptime monitoring or error reporting, `main` is not branch-protected on a public repository,
   Dependabot is disabled, and off-server backups are an unconfirmed owner action.

## 3. Repository and development status

| Item | State (evidence) |
|---|---|
| `main` | `ff5bda8` "Remove duplicated lesson content and check questions (#14)", 2026-12-21 03:35 UTC |
| Latest pushed commit | Same `ff5bda8` (on `main` and `claude/keen-goodall-ln3tin`) |
| Open pull requests | **None** (`gh api pulls?state=open` returned empty) |
| CI | Last 10 runs green; `main` @ `ff5bda8` run 50722191815 = success |
| Deploy workflow | Exists (`workflow_dispatch`); **never run** (0 dispatch runs) |
| Uncommitted changes | None at audit start |
| Stale remote branches | `claude/jolly-bohr-27rao6` (its 8 Linux lessons are all on `main`, superseded), `claude/eloquent-ptolemy-omk9cb` (one docs commit; the doc exists on `main`), `claude/stoic-sagan-brgz8m` and `claude/keen-goodall-ln3tin` (fully merged). All safe to delete; deletion left to the owner. |
| Branch protection on `main` | **None** (API: "Branch not protected") |
| Dependabot alerts | **Disabled** |
| Repository visibility | Public |

## 4. Architecture summary (as implemented)

- **Frontend:** Next.js 16.5 App Router, React 19.3, Tailwind 4.3. Server Components by default; 26 pages
  under `src/app/(app)`, bottom tab bar on mobile, sidebar on desktop, dark mode. Markdown through
  `react-markdown` with no raw HTML.
- **Backend:** Server Actions (36 exported actions in 10 files) and 3 route handlers (`/api/health`,
  `/api/chat` streaming, `/api/reading`). Data access in `src/lib/db/queries/*` (server-only).
- **Database:** PostgreSQL 16 + Drizzle; 24 tables; 6 migrations (`0000`–`0005`), all applied cleanly to
  a fresh database in this session; CI checks migrations are in sync with the schema.
- **AI:** `src/lib/ai/client.ts` wraps every call: budget check before, usage recorded after, error
  mapping, refusal handling, three modes (`live`, `mock`, `off`). Six features: tutor (streamed), lesson,
  quiz, flashcards, design review, source lesson. Without a key, an offline tutor answers from lesson
  sections (BM25).
- **Code runner:** separate container (`runner/`), Node built-ins + gcc, C11 only; network-less
  `sandbox` network, read-only root, all capabilities dropped, non-root, pids/memory/CPU limits, prlimit
  and wall-clock timeouts per job.
- **Auth:** single password (scrypt hash in env), HS256 JWT cookie (httpOnly, Secure in production,
  SameSite=Lax, 30-day TTL), `proxy.ts` verifies the JWT signature on every non-public request,
  `requireSession()` in every Server Action, route handler and the `(app)` layout; 5 failures per IP per
  15 minutes.
- **PWA:** manifest, hand-written service worker, offline page, per-track downloads to the Cache API,
  cleared on sign-out.
- **Deployment:** Docker Compose (`app`, `db`, `runner`) behind the existing Traefik; `deploy.sh`
  (preflight, pre-deploy `pg_dump`, health gate, automatic rollback) and `install.sh` (one command for
  the owner). Both rehearsed in CI with real Traefik.

## 5. Production (read-only checks, 2026-12-21 05:14 UTC)

| Check | Result |
|---|---|
| `GET /api/health` | 200 `{"status":"ok"}` → app and database reachable |
| `GET /` logged out | 307 → `/login` |
| `POST /api/chat` logged out | 401 |
| Security headers | HSTS (1 year, includeSubDomains), CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, `X-Robots-Tag: noindex` — all present |
| `robots.txt` | Disallow all |
| HTTPS certificate | TLS handshake succeeds. Issuer and expiry **not independently verified**: this sandbox's egress proxy re-terminates TLS. Earlier report says Let's Encrypt, valid to 2027-03-20. |
| Service worker | Identical to `main` (file unchanged since PR #3, so this proves nothing about the version) |
| **Deployed version** | `b917452` (PR #35) since 2026-12-23. At the audit it was a commit ≤ `2a1147e` (PR #5); see §2.1. |
| Runner container, DB container health, RAM, disk, backups, cron | **BLOCKED** — needs the owner to run commands on the VPS |
| AI mode in production (key present?) | **Unknown** — visible only after login |

## 6. Test and quality results (all executed in this session)

| Check | Command | Result |
|---|---|---|
| Secret scan | `npm run check:secrets` | **PASS** (403 tracked files) |
| Coverage docs current | `npm run coverage -- --check` | **PASS** |
| Lint | `npm run lint` | **PASS** (0 problems) |
| TypeScript | `npm run typecheck` | **PASS** |
| Unit + integration (Postgres 16) | `npm test` | **PASS** — 26 files, 198 tests, 0 skipped |
| Database tests | (part of integration: seed, learning, library, plan, studio, interview, auth) | **PASS** |
| Runner (real gcc) | `tests/integration/runner.test.ts` | **PASS** — all 16 solutions pass, all 16 starters fail, loop timeout, crash reported |
| Production build | `npm run build` | **PASS** |
| E2E (Playwright, Pixel 7 + AI-off server) | `npx playwright test --trace off` | **PASS** — 35/35 (29 mobile + 6 AI-off) |
| Auth tests | unit (9), integration, E2E `auth.spec.ts` | **PASS** |
| PWA tests | E2E `pwa.spec.ts`, `offline.spec.ts` | **PASS** |
| Mobile responsiveness | E2E at Pixel 7; page sweep at 360 px (dark), Pixel 7 and 1280 px with axe (PW-15) | **PASS** — no tablet width, full suite at Pixel 7 only |
| API tests | `/api/chat` and `/api/reading` via E2E and integration | **PASS, partial** — no direct contract tests for error paths |
| Dependency audit (production deps) | `npm audit --omit=dev` | **0 vulnerabilities** |
| Dependency audit (all) | `npm audit` | 4 moderate, all dev-only (`drizzle-kit` → `@esbuild-kit/*` → old `esbuild` dev-server CORS issue) |
| Docker image builds, runner smoke test, deploy rehearsal | CI job `docker` | Not run locally this session; **green in CI** for `ff5bda8` |
| Live AI (real Anthropic API) | — | **NOT RUN** (no key; tests must use `AI_MOCK=1`) |

## 7. Security assessment

No critical vulnerability was found, so no emergency fix was applied.

| Finding | Severity | Note |
|---|---|---|
| `main` unprotected on a public repo; agents have merge rights | Medium | Enable branch protection requiring CI (owner setting) |
| Dependabot / secret-scanning alerts disabled | Medium | Owner setting |
| Pages rely on the layout + `proxy.ts` for auth; most pages and data queries do not call `requireSession()` themselves | Low | `proxy.ts` verifies the JWT signature on every request, so this is defence-in-depth only. Next 16's own guide warns against layout-only checks. |
| No session revocation (stateless 30-day JWT; logout only deletes the cookie) | Low | Rotating `SESSION_SECRET` is the only kill switch |
| Runner relies on Docker default seccomp and a shared kernel | Low (single user) | Acceptable for one trusted learner; not for multi-user |
| ~~Usage likely not recorded if a tutor stream is aborted mid-way~~ | Fixed | Confirmed by a test that failed before the fix; partial usage is now recorded (PW-17) |
| CSP allows `'unsafe-inline'` scripts | Low | Required by Next without nonces; documented trade-off |

## 8. Completion scorecard (summary)

Method: each area has a fixed list of acceptance criteria (the features you listed). COMPLETE = 1,
PARTIAL = 0.5, NOT STARTED / BROKEN / BLOCKED = 0. Percentage = points ÷ criteria. Curriculum uses a
weighted content formula. Full per-criterion breakdown in
[feature-completion-matrix.md](feature-completion-matrix.md).

| Area | Score | Points |
|---|---|---|
| Core application | **94 %** | 7.5 / 8 (75 % at audit; +PW-12 search page, +PW-37 study profile, +PW-15 responsive/a11y) |
| Learning engine | **96 %** | 11.5 / 12 (88 % at audit; +PW-13 offline sync, +PW-14 daily plan) |
| Curriculum | **94 %** | weighted (see curriculum report; 77 % at audit, +PW-08, +PW-10, +PW-09, +PW-11) |
| AI capabilities | **57 %** | 4 / 7 (50 % at audit; +PW-20 debugging assistant, decode complete, AI part mock-verified) |
| GitHub integration | **93 %** | 6.5 / 7 (57 % at audit; +PW-19 licence attribution, +PW-22 registry, content search, multi-file lessons) |
| Coding labs | **93 %** | 6.5 / 7 (64 % at audit; +PW-23 code editor, +PW-24 C++, +PW-26 syscall allowlist) |
| System Design Studio | **94 %** | 7.5 / 8 (75 % at audit; +PW-28 diagrams, +PW-29 silicon scenarios) |
| Interview preparation | **100 %** | 8 / 8 (75 % at audit; +PW-30 coding drills run, +PW-31 story bank, +PW-32 Linux and GPU drills) |
| Infrastructure and deployment | **65 %** | 6.5 / 10 (50 % at audit; +error logging, PW-04; +live site on `main`, PW-01) |
| Testing and security | **92 %** | 11 / 12 (88 % at audit; +PW-15 viewport and axe tests) |

These measure breadth against your feature list, not polish. A 75 % area still has the gaps listed in
the matrix.

## 9. Readiness verdicts

- **Production readiness: conditionally ready for one user.** The stack is sound and well tested, but
  the live site has no external monitoring and its backups are unverified (it was brought up to
  `main` on 2026-12-23, PW-01). Ready once P0/P1 items PW-03 to PW-05 are done.
- **Curriculum readiness: usable for serious study now; not yet senior-complete.** All 136 lessons
  are hand-written with checks since PW-08 (2026-12-21). Every lesson has references (PW-10) and the 14 shallow
  lessons were expanded (PW-09). What remains is applied practice for the lessons without any.
- **Estimated remaining work:** about **70 engineer-days** (±30 %) for everything in Phases 1–6, plus an
  optional 10–15 days for QEMU-based Linux driver labs. Breakdown in the roadmap.

## 10. Recommended next milestone

**"Production current and observable"** (Phase 1, ~4–5 days, mostly small): the owner redeploys `main`;
add a `/api/version` endpoint so the live commit is verifiable; uptime monitoring; confirm nightly and
off-server backups with one restore drill; branch protection and Dependabot; one live AI smoke test with
the owner's key. Then Phase 3's seven missing lessons.
