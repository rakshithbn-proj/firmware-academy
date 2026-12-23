# Technical Debt Register

Audit date 2026-12-21, commit `ff5bda8`. Each item was found by reading code or by commands run in this
audit. "Likely" marks findings from code reading that were not reproduced.

| ID | Area | Debt | Impact | Fix | Effort | Priority |
|---|---|---|---|---|---|---|
| TD-01 | Ops | **Fixed** (PW-02): No way to ask production which commit it runs (no `/api/version`, no build SHA in HTML) | Drift went unnoticed: live is ≥ 9 PRs behind | Bake `GIT_SHA` into the image at build; expose it in `/api/health` or `/api/version`; check it in `deploy.sh` and the installer | 2–3 h | P1 |
| TD-02 | Ops | **Partly fixed** (PW-04: error logs, webhook, backup uptime workflow; owner monitor pending): No uptime monitoring, alerting or error reporting; logs only in Docker json-file (10 MB × 3) | Outages and server errors are invisible | External uptime check on `/api/health`; structured error logging; optional self-hosted error tracker | 0.5–1 d | P1 |
| TD-03 | Ops | Backups: pre-deploy dumps only on the same disk; nightly cron and off-server copy are unconfirmed owner actions; restore never tested on production | Disk loss = loss of all progress | Owner installs cron, chooses off-site target, runs one restore drill | 0.5 d (owner) | P1 |
| TD-04 | Security | **Fixed** (PW-16): Pages and most data queries rely on `(app)/layout.tsx` + `proxy.ts` for auth; only actions/routes call `requireSession()` | Defence-in-depth gap (proxy verifies the JWT, so not exploitable today). Next 16 guide advises against layout-only checks | Move `requireSession()` into the query layer (or each page) | 0.5–1 d | P2 |
| TD-05 | Security | **Fixed** (PW-16): Stateless 30-day JWT; logout only clears the cookie; no server-side revocation | A stolen cookie works for 30 days | Session version in DB or env; bump on logout-all | 0.5 d | P2 |
| TD-06 | Security / repo | **Partly fixed** (CodeQL, Dependabot config; owner settings pending): `main` unprotected on a public repo; Dependabot and secret-scanning alerts disabled; no SAST in CI | A bad push to `main` bypasses CI; vulnerable deps unnoticed | Owner enables protection (require `verify` + `docker`), Dependabot, secret scanning; add CodeQL | 1–2 h | P1 |
| TD-07 | AI | **Fixed** (PW-17, confirmed by a failing test): Likely: when a tutor stream is aborted, `mapError` runs before `record`, so consumed tokens are not recorded | Monthly budget can under-count | Record usage from partial stream / `finally` | 2–4 h | P2 |
| TD-08 | AI | Live Anthropic integration (beta structured outputs, server-side fallbacks, caching) never exercised in any test or verified environment | A live-only failure would surface first in production | One manual live smoke test per AI feature with a capped key; record results | 2 h + small spend | P1 |
| TD-09 | Runner | C11 only (no g++), no sanitizers, default seccomp | Blocks C++ labs; weaker isolation than gVisor | Add g++; optional `-fsanitize=address,undefined` mode; custom seccomp profile | 1–2 d | P2 |
| TD-10 | Editor | RESOLVED 2026-12-23 (PW-23, CodeMirror 6; no inline error markers yet). Was: `<textarea>` editor: no syntax highlighting, indentation or error markers | Poor coding-lab experience on mobile and desktop | Monaco (lazy-loaded, check CSP worker rules) or CodeMirror 6 (lighter, better on mobile) | 1–2 d | P2 |
| TD-11 | Docs | **Fixed** (PW-33): Docs drift: CLAUDE.md and older docs say "seven tracks" (there are ten); PROGRESS/HANDOFF describe production as current; Phase 9 rows claim ✅ for features this audit rates PARTIAL | Misleads future sessions | Correct on the next docs pass (this audit's reports are the reference) | 1 h | P2 |
| TD-12 | Deps | 4 moderate dev-only vulnerabilities via `drizzle-kit` → `@esbuild-kit/*` → old `esbuild` | Dev server only; no production impact | Upgrade drizzle-kit when a fixed release exists | 1 h | P3 |
| TD-13 | CD | `deploy.yml` never run; its secrets are probably unset | Dead code path that may rot | Either configure (owner, needs SSH key — previously declined) or document as dormant | 0.5 h | P3 |
| TD-14 | Repo hygiene | Stale branches: `claude/jolly-bohr-27rao6`, `claude/eloquent-ptolemy-omk9cb` (superseded), `claude/stoic-sagan-brgz8m`, `claude/keen-goodall-ln3tin` (merged); local `main` ref stale in this container | Confusion about where work lives | Owner deletes them (or authorises Claude to) | 10 min | P3 |
| TD-15 | Content | 100 of 129 lessons have no References section; none link primary sources | Trust and correctness for standards content | See curriculum report | 3–4 d | P1 |
| TD-16 | Content | 14 shallow lessons (399–900 words) | Weak foundations for senior interviews | Expand with worked examples and failure analysis | ~7 d | P1 |
| TD-17 | Testing | E2E runs only at Pixel 7; no accessibility scan; no direct API error-path tests | Layout and a11y regressions at other sizes | Add a desktop and a small-phone project; `@axe-core/playwright`; route-handler tests | 1 d | P2 |
| TD-18 | Offline | Offline mode is read-only; no queue for quiz answers, completion or notes | Learning on a plane loses progress | IndexedDB outbox + replay through Server Actions | 2–3 d | P2 |
| TD-19 | Search | BM25 search implemented but only used by the offline tutor | Lessons can't be found by keyword | Expose a search page reusing `learning/search.ts` | 0.5–1 d | P2 |

## Duplicate, abandoned or incomplete work

- **Duplicate lesson content** between PR #13 and earlier lessons was found and removed in PR #14
  (`docs/pr13-lesson-overlap.md`). The previous audit's list of repeated explanations (chain of trust ×4,
  DMA cache maintenance ×3, page tables ×3) was partly addressed by cross-links; no new duplicates were
  found in this audit, but no exhaustive similarity scan was run.
- **Abandoned branches:** `claude/jolly-bohr-27rao6` (8 Linux lessons; all 8 exist on `main` via PR #8 —
  superseded) and `claude/eloquent-ptolemy-omk9cb` (one docs commit whose file is on `main`).
- **Incomplete:** seven outline lessons; the manual deploy workflow; AI features unverified live.
