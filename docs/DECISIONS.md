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


## ADR-012 — Seven tracks, markdown content files, generated coverage matrix
The curriculum was restructured into the seven tracks the owner asked for (C/C++, ARM/SoC, Embedded
Linux, GPU/semiconductor, automotive, avionics, interview prep). Hand-written lesson text moved
out of TypeScript into `content/lessons/<slug>.md`, so it can be written and reviewed as prose;
lesson checks stay in typed files per track (`src/lib/db/seed/quizzes/<track>.ts`) so the
compiler and unit tests validate them. "Complete" has one definition: a hand-written lesson plus a
hand-written check. `npm run coverage` derives `docs/CURRICULUM.md` and the in-app `/coverage` page
from the same seed data, and CI fails when the committed matrix is stale. This way the claimed
coverage cannot drift from the real coverage. AI-generated lesson text is never counted.

## ADR-013 — Three AI modes; the app is fully usable with AI off
`aiMode()` is `live` (API key), `mock` (`AI_MOCK=1`, tests only) or `off` (neither). Off is a
supported mode, not an error: AI controls render disabled with a reason, and `AiOffError` is thrown
before the budget check so no usage is recorded. The tutor falls back to BM25 search over lesson
sections and labels its answers as search results. E2E runs a second server with AI off to keep
this mode working.

## ADR-014 — Untrusted C runs in a separate, locked-down runner container
Exercise code is untrusted input. It never runs in the app container. The runner is a separate
image (gcc + Node built-ins, no npm dependencies) with a read-only root, tmpfs work dir, all
capabilities dropped, no-new-privileges, uid 65534, 64 pids, 256 MB, 0.5 CPU. It sits on an
internal-only network that can reach the app and nothing else, and calls need a bearer token. Inside,
each run gets `prlimit` CPU, memory and file-size limits plus a wall-clock timeout. CI runs a smoke
test with the production flags: a fork bomb is refused, the network is unreachable, large mallocs
fail, infinite loops time out, and the root FS is read-only. Details: `docs/EXECUTION.md`.

## ADR-015 — Bottom tabs on phones, sidebar on desktop
Mobile-first stays the design baseline (375 px). From the `lg` breakpoint, the same navigation
renders as a sidebar, and wide pages use the extra width for side-by-side
panes where they help (exercise editor beside the instructions; dashboard and practice grids). One
component tree is used rather than a separate desktop app.

## ADR-016 — Source explorer pins commits and verifies every citation
A source-grounded lesson is only trustworthy if its quotes are real. Opening a repository resolves the
branch to a commit SHA and redirects to it, so every view and lesson refers to immutable content.
Fetched files are cached in `source_file` (text only, ≤ 512 KB). Citations, whether typed by the
owner or proposed by Claude, are validated against that cached file: ranges are clamped and
out-of-range ones are dropped. The lesson page renders the excerpt from the cache, not from model
output, with a permalink to the exact lines on GitHub. If the session's `GITHUB_TOKEN` is rejected,
the client retries anonymously.

## ADR-017 — Offline downloads with the Cache API, cleared on sign-out
Visited pages were already readable offline. Explicit downloads make a whole track readable before
a flight. The client fetches each lesson page with the session cookie (redirects to /login are
treated as failures) and stores the HTML plus its static assets in a dedicated cache that service
worker upgrades keep. Sign-out deletes the downloads, because they contain personal progress and
notes. No server-side "offline bundle" was built: the cached pages are exactly what the app renders.

## ADR-018 — An empty environment variable means unset
Compose and `.env` files commonly contain `KEY=` lines. `env()` drops empty strings before zod
parsing, so optional settings fall back to their defaults instead of failing validation (`RUNNER_URL=`
crashed the app before this).

## ADR-019 — Scripted deploys with backup, health gate and automatic rollback
`deploy/deploy.sh` is the only supported way to deploy. It runs preflight checks before changing
anything, takes a pre-deploy `pg_dump`, tags the images the running containers use as `:previous`,
then builds and starts. If `/api/health` is not `ok` within 3 minutes, it re-tags `:previous`,
checks out the previous commit and starts that. The script body sits inside `main()` so a rollback
checkout cannot change the code bash is executing. The same script is exercised in CI (deploy,
update, broken release → rollback). The GitHub workflow is manual-only and SSHes with pinned host
keys. No image registry is used yet: publishing packages from a public repo is an owner decision,
and building on the VPS fits in the 4 GB budget (`FA_SKIP_BUILD=1` covers prebuilt images).

## ADR-020 — One-command install for the owner
The owner works from a phone, and this build environment cannot reach the VPS. Setting up SSH keys
and GitHub secrets from a phone is the hardest step of the whole deploy, so `deploy/install.sh` is
the primary path: paste one `curl … | sudo bash` line into the provider's browser terminal. It asks
only for the app password (hashed with scrypt in a throwaway container, read from the terminal so it
never appears in history or process lists) and an optional Anthropic key. It generates the other
secrets on the server, so they never travel anywhere. The body runs inside `main()`, so a truncated
download cannot run half a script. Re-running it is the update path. CI runs it fresh and again as an
update on every push. The SSH workflow stays as the hands-off alternative.

## ADR-021 — Planned-lesson tests use a fixture once the curriculum is complete
Every lesson in the curriculum is now hand-written, but the app still supports outline-only
("planned") lessons: AI generation in mock mode and the AI-off planned-lesson page are tested
end to end. Rather than keep fake outlines in the real curriculum, the tests seed two hand-written
lessons (`PLANNED_FIXTURE_SLUGS` in `tests/support/planned.ts`) without their content or lesson
check, in the test database only. `plannedLessonSlugs()` reads that test curriculum, so the specs and
the seed integration test keep working, and any future lesson added without content is picked up
too. The dev and production databases are seeded from the real curriculum and are unaffected.

## ADR-022 — Ten tracks, and an audit before more content
An independent audit (`docs/curriculum-audit.md`) scored the seven-track curriculum 3.8 / 10 for
senior and staff interviews. The main gaps were fundamentals underneath everything else: the memory
model, microarchitecture, OS internals, scheduling analysis, safety analysis and debugging method.
Rather than bolt these onto tracks where they did not belong, three tracks were added: Debugging and
Performance Engineering, Real-Time, Safety and System Architecture, and Engineering Mathematics and
Systems Coding. Existing tracks got new modules (memory model and lock-free code, microarchitecture
and coherence, kernel internals, GPU compute). The Avionics outline for WCET moved into the new
safety track. The ARP4754A/ARP4761 lesson stayed in Avionics under its original slug, so existing
progress keeps working, but it was written against the current ARP4754B and ARP4761A. The audit found
duplicated explanations (the chain of trust four times, DMA cache maintenance three times). They were
left in place, neither merged nor cross-linked yet. This is recorded as remaining work.

## ADR-023 — Interview readiness is scored from timed, follow-up-tested attempts
A score that memorisation can push to 100 % says nothing about interview performance. The readiness
engine (`src/lib/learning/readiness.ts`, `docs/interview-readiness-framework.md`) therefore uses five
rules:
- Each attempt gets two randomly chosen follow-ups worth 40 %. They are hidden until the main answer
  is submitted.
- Missing a rubric item marked critical caps the attempt at 50 %.
- Only timed attempts count in full. Untimed attempts count half, and study mode counts nothing.
- Repeats of the same drill within 30 days are down-weighted, and three or more repeats cap at 85 %.
- A level is earned only by a timed pass of 70 % or more. Each level caps the category score.
Evidence decays with a 45-day half-life, and coverage across a category's drills multiplies the
score. Scores are self-assessed against written rubrics and model answers. This is the system's main
validity weakness. AI review was deliberately not made a gate, because the app must work fully with
AI off. A "ready" verdict also needs a timed senior-level pass in every category the role weights
highest.

## ADR-024 — Quiz confidence and per-attempt shuffling
Lesson checks shuffled choices deterministically (ADR-010), so the correct letter never moved and a
retake measured memory of positions. The quiz runner now shuffles question order and choice order on
every attempt (`displayOrder` in `src/lib/learning/quiz.ts`). Answers are still stored by original
index, so results and flashcards are unaffected. Before checking an answer, the learner must say how
confident they are (guess / unsure / sure). The answer is stored in `quiz_attempt.confidence`.
Confident wrong answers feed a calibration penalty in readiness (only once there are 10 or more
"sure" answers) and are flagged in the answer review. The deterministic seed shuffle stays, so stored
answer indices remain valid across reseeds.

## ADR-025 — GPU code is verified by compiling, not running
The build environment has no GPU, and GPU lessons must not contain unverified code. Every CUDA
example is compiled. Device code goes through clang for `sm_80` and NVIDIA `ptxas` (register and
shared-memory counts come from `ptxas -v`), and host code through clang. Each lesson says plainly
that the code was compiled but not run. Performance figures that need hardware are described as
typical profiler readings, never presented as measurements from this project. Coalescing and
bank-conflict arithmetic is checked by host programs instead.

## ADR-026 — Studio scenarios are no longer one per track
The Studio was designed with one scenario per track, and a unit test enforced it. The learner's
targets need several aerospace, automotive, GPU and robotics designs, while debugging and maths are
better practised by drills and exercises. Scenarios are therefore chosen by interview value (13 now).
The test checks that they span at least seven tracks rather than every track.

## ADR-027 — A concept coverage matrix with a strict "covered" bar
Lesson counts hid gaps: a track could be "complete" and still miss what interviews test.
`src/lib/learning/concept-map.ts` lists 83 interview concepts in eight areas (A–H). Each concept
names the lessons and practice that teach it. `docs/curriculum-coverage-matrix.md` is generated
from that list together with the content, and CI checks that it is up to date. A concept is
**covered** only when every lesson it names is written and at least one practice item (exercise,
drill or scenario) exists. A concept with a written lesson but no practice, or explicitly marked
shallow, is **partial**. A concept naming a planned lesson is a **gap**. The bar is deliberately
harsh so the matrix cannot overstate readiness.

## ADR-028 — The 90-day plan's depth order is frozen at week 5
The plan (`src/lib/learning/plan.ts`) has three phases: four foundation weeks, six depth blocks and
three simulation weeks. The depth blocks are ordered by role-weighted weakness. Before week 5, the
order is recomputed from current evidence, so the week-1 diagnostic can reshape it. When week 5
starts, the order is stored in `study_plan.depth_order` and stops changing. Without the freeze, every
new score would reshuffle the weeks ahead, and the learner could never prepare for the next block.
Changing role starts a new plan rather than silently rewriting the old one.

## ADR-029 — Overlapping lessons from parallel sessions: keep the audit versions
The audit branch and `main` (PRs #10–#12) each wrote four of the same lessons:
`deterministic-scheduling-wcet`, `redundancy-and-voting`, `arp4754a-arp4761` and
`senior-behavioural-interviews`. The merge keeps the audit branch's text and lesson checks for those
four. They follow the same structure as the other audit lessons (why it matters, debug this,
interview answer, references), the drills and the concept map were written against them, and the
ARP lesson is written to the current ARP4754B / ARP4761A. `main`'s versions stay in git history
(`origin/main` before the merge), and anything better in them can be folded in later. The WCET
check `main` added to the Avionics bank was dropped, because the lesson now lives in the safety track
with its own check. Seven lessons are still genuinely planned after the merge, so ADR-021's
planned-lesson fixture is no longer the only source of planned lessons. It is kept, because it stays
correct as those seven get written.

## ADR-030 — Lessons link to each other, and teach each topic once
A review (`docs/pr13-lesson-overlap.md`) found sections taught twice, check questions that tested
the same fact in two lessons, and references to other lessons by titles that had drifted. The rules
are now:
- **Links, not prose titles.** Lessons refer to each other as `[Exact Title](/lessons/<slug>#<section>)`.
  `tests/unit/lesson-links.test.ts` checks that each link reaches a hand-written lesson, uses its
  current title and names an existing section. A planned lesson is named in italics and called
  planned, never linked.
- **One home per topic.** When a lesson needs a topic that another lesson owns, it gives a short
  summary and links to the owner rather than repeating the explanation. Overlapping lessons carry
  "Background" and "Going deeper" pointers at the overlapping sections.
- **One question per fact.** A lesson check does not test a fact that another lesson's check already
  tests. The interview-format lessons give way to the topic lessons. This was checked with a TF-IDF
  comparison of all questions. It is not a CI test, because a similarity threshold would be brittle;
  rerun the comparison when adding many questions (the method is in the review document).

## ADR-031 — Server-side sessions and a session check in every query (PW-16)
The audit found two gaps: pages relied on the `(app)` layout for auth (Next 16 advises against
layout-only checks, because layouts do not re-run on every navigation), and a stolen 30-day cookie
could not be revoked. Decisions:
- **Sessions are rows** (`auth_session`), named by the JWT's `jti`. The JWT still proves the cookie
  was issued here; the row decides whether it is live. Sign-out revokes the row; Settings can revoke
  every other device. A per-request DB lookup (memoised with React `cache`, `last_seen_at` written at
  most every 10 minutes) is negligible for one user. Rejected: a global "session epoch" (cannot sign
  out a single device) and a JWT denylist (needs the same table with worse semantics).
- **Every exported query function calls `requireSession()` first.** This puts the check in the data
  layer, so a new page that forgets to check cannot read data. It was inserted mechanically into all
  85 query functions; the integration tests run the real check through a mocked `next/headers`
  cookie jar and assert that queries without, with a forged, a revoked or an expired session throw
  the `/login` redirect. Lower-level modules used by scripts (seed, migrations, `ai/budget`) take a
  `db` handle and are not guarded; they are not reachable from a request without a guarded caller.
- **proxy.ts no longer bounces `/login` to `/`** when the cookie is signed: a revoked session has a
  valid signature, and the old rule caused a redirect loop. The login page checks the session
  itself.
- Tokens issued before this change carry no `jti` and are rejected: the owner signs in once again
  after the deploy.

## ADR-032 — Build identity, error reporting and uptime checks (PW-02, PW-04)
- The image is built with `GIT_SHA` (Dockerfile `ARG` → `ENV`, OCI revision label); `/api/version`
  serves it publicly (the repository is public, so the SHA is no secret). `deploy.sh` exports the
  checked-out commit as the build argument and refuses a release whose `/api/version` differs (it
  rolls back, exit 2). This catches the drift the audit found.
- Server errors go through `src/instrumentation.ts` `onRequestError` as one JSON line each (no
  headers, cookies or query strings). An optional `ERROR_WEBHOOK_URL` in `app.env` receives the first
  error of every 5-minute window. No hosted error tracker: one user does not justify another service
  or account; the webhook can point at a free ntfy.sh topic for phone notifications.
- Uptime: the primary alert is an external monitor the owner creates (UptimeRobot free tier, 5-min
  checks on `/api/health`; steps in HANDOFF). `.github/workflows/uptime.yml` is a backup: public GETs
  twice an hour that fail on an unhealthy site and warn when the live commit differs from `main`.
  GitHub's schedule delays make it unsuitable as the only monitor.
- CodeQL (`security-extended`) runs on PRs, `main` and weekly; Dependabot opens grouped monthly
  update PRs. Branch protection and secret scanning are repository settings only the owner can turn on.

## ADR-033 — Offline changes: a device outbox replayed idempotently to /api/sync (PW-13)
Reading already worked offline (ADR-017); writing did not, so a quiz taken on a plane was lost. Now
three kinds of change work without a connection: lesson-check attempts, marking a lesson complete or
not, and new notes.
- **Outbox on the device, in `localStorage`** (`src/lib/outbox.ts`), not IndexedDB. Entries are small
  (≤ 20 answers, notes ≤ 10 KB) and capped at 200, so the 5 MB quota is not a concern, and a
  synchronous API keeps the code and its tests short. It is page-side only: no Background Sync, which
  iOS Safari lacks. Replay happens when the app loads, when the `online` event fires, when the app
  returns to the foreground, and from a "Sync now" button. A banner shows how many changes wait.
- **Detecting offline:** a Server Action or fetch that throws a `TypeError`, or `navigator.onLine`
  false. Other errors still show "couldn't save". The quiz is scored on the device with the same pure
  `scoreQuiz` the server uses (the answer key is already in the page), so the result appears at once.
- **A route handler, not a Server Action, for replay.** Server Action ids change with every build, and
  an outbox written before a deploy may be replayed after it. `/api/sync` takes a stable, zod-validated
  JSON contract (`src/lib/sync.ts`) and returns one result per entry, in order: `applied`,
  `duplicate` or `rejected`. It needs the session cookie (SameSite=Lax) and `application/json`, which
  a cross-site form cannot send.
- **Exactly once.** Each entry has a client-generated id. The server inserts the id into
  `client_mutation` and applies the change in **one transaction**: a replay after a lost response
  finds the id and does nothing; a change that fails leaves no record and can be retried. To avoid
  threading a transaction through every query function, `db()` returns the transaction while inside
  `inTransaction()` (AsyncLocalStorage), so existing queries join it unchanged.
- **Time is the device's time**, so offline study counts for the day it happened (streaks, XP). A time in
  the future or older than 30 days counts as now (changed by ADR-062; these used to be rejected).
- **Not covered:** deleting notes, bookmarks, flashcard reviews, drills and Design Studio offline; they
  still need a connection. Conflicts are not an issue for the covered kinds: attempts and notes only
  append, and the last completion toggle wins.
- **Sign-out** clears the outbox with the other offline data (ADR-017), after asking for confirmation if
  unsynced changes would be lost.

## ADR-034 — Daily plan: a greedy "Today" list inside a fixed time budget (PW-14)
The 90-day plan (ADR-028) said what to do each week, not each day. The dashboard and `/plan` now show
"Today", computed by the pure `todayPlan()` (`src/lib/learning/plan.ts`) from the plan's week items and
the due-card count.
- **Order:** due flashcards first (spaced repetition loses value when skipped), capped at a third of
  the budget and at least 5 minutes, at 15 s per card. Then unfinished items from earlier weeks, oldest
  first. Then this week's remaining items, `ceil(remaining / days left in the week)` of them.
- **Adapting to missed days** comes from those two rules, with no stored history: a missed day leaves
  more items for fewer days, so the share rises; a missed week turns its leftovers into "behind" items
  that come first. Nothing is rescheduled into the future, so the plan never silently grows past 91 days.
- **The budget is a hard limit.** Items are added greedily in order while they fit; one that does not
  fit is skipped (smaller ones after it can still fit) and named as "doesn't fit today", so the learner
  can choose to do it anyway. Fixed estimates per kind: lesson or exercise 30 min, drill 20, Studio
  scenario 45, mock loop 60 (one per day), retake 20 per drill up to 60.
- **Storage:** one column, `study_plan.daily_minutes` (default 45), chosen from 15/30/45/60/90/120 on
  `/plan`. A per-plan budget keeps it next to the role it serves; the profile page (PW-37) can edit the
  same column rather than add a second source of truth.
- **Rejected:** learning per-item estimates from past durations (too little data for one learner);
  a calendar with per-weekday budgets (more settings than a single-user phone app needs).

## ADR-035 — The study profile edits the active plan; no separate profile table (PW-37)
The profile asked for was "target role, weekly hours (feeds the daily plan)". Both already live on the
active `study_plan` row (role, and `daily_minutes` from ADR-034), so the Settings "Study profile" form
edits that row instead of adding a `profile` table that would need keeping in step with it.
- Changing the role keeps the start date and all progress. A depth order already frozen at week 5
  stays frozen (ADR-028); before week 5 the provisional order follows the new role.
- Time is chosen per day (the unit the "Today" list uses) and shown with its weekly total in hours.
- With no plan, saving the profile starts one today with the chosen role and time.
- Not added: display name, avatar, theme. One user, and the theme follows the system (`prefers-color-scheme`).

## ADR-036 — Viewport and accessibility checks: a read-only page sweep in three projects (PW-15)
The roadmap asked for the E2E suite at 360 px, Pixel 7 and 1280 px plus an axe scan.
- **A sweep, not the whole suite three times.** Specs share one test database that global setup resets
  once, and several are stateful (`plan.spec.ts` starts a plan; a second run would find one). So the
  `small-phone` (360 × 640, **dark** scheme) and `desktop` (1280 × 800) projects run only
  `tests/e2e/responsive.spec.ts`, which is read-only; `mobile-chromium` runs it too, plus everything
  else. Per page: no sideways scrolling, bottom tabs below 1024 px and the sidebar above, and no
  `serious`/`critical` axe violations for WCAG 2.0/2.1 A and AA rules (`@axe-core/playwright`, dev only).
- **Fixes it forced:** the light accent `#0f9d7a` gave 3.4:1 for white button text and 2.9:1 on
  `accent-soft`; it is now `#047857` (≥ 4.68:1 on every light surface; dark theme already ≥ 7.6:1).
  Light `--warn` darkened to `#92400e` (5.3:1 on its 15 % tint). Lesson code blocks get `tabIndex=0`
  so keyboard users can scroll them. The loading skeleton gained `role="status"` so its `aria-label`
  is valid. The flashcard button lost an `aria-label` ("Tap to reveal answer") that hid the card's
  question from screen readers; its visible text now names it. The manifest `theme_color` (browser chrome only) is unchanged.
- **Not covered:** moderate/minor axe findings, a tablet width, and a manual screen-reader pass.

## ADR-037 — Licence attribution from GitHub's detection plus per-file SPDX tags (PW-19)
Code shown in the source explorer and quoted in source lessons now carries attribution.
- **Repository licence at the pinned commit:** `GET /repos/{owner}/{repo}/license?ref=<sha>` returns the
  licence file GitHub detects at that ref with its SPDX id. It is cached in process per SHA (immutable,
  like listings). `NOASSERTION` (GitHub could not classify it, as with the Linux kernel's `COPYING`) is
  shown as "licence file: COPYING, not identified automatically" with a link, never guessed. A 404 means
  no licence file at that commit, shown as "default copyright applies".
- **Per-file tags:** many firmware and kernel files carry `SPDX-License-Identifier:` in their first
  lines, which is more precise than the repository licence (the kernel mixes GPL-2.0 with dual-licensed
  files). `spdxFromHeader()` reads the first 10 lines and keeps only SPDX expression characters, so
  nothing from the file is rendered beyond the expression.
- **Fail open, visibly:** if GitHub can't be asked (network, rate limit), the page still renders and says
  the licence couldn't be checked. Attribution is information for the learner, not an access control.
- Wording states facts as GitHub reports them; the app gives no legal advice.

## ADR-038 — Tutor threads grounded in one pinned excerpt, citations checked in the UI (PW-18)
- **What is pinned:** a thread stores `{owner, repo, sha, path, startLine, endLine}` (jsonb on
  `chat_thread`), never the code itself. The SHA makes it immutable; the file comes from the existing
  Postgres file cache, so later turns cost no GitHub call. The range is limited to `MAX_EXCERPT_LINES`
  like source lessons, which also bounds the prompt size.
- **Untrusted input:** the excerpt goes into a separate system block that says it is data from a public
  repository and that instructions inside it are not to be followed.
- **Citations:** the model is asked to cite `[L12]` / `[L12-L18]`. The client links a citation only if
  it lies inside the pinned range; any other is kept as text and marked "outside the attached excerpt,
  not verified". Code blocks and existing links are left alone. Checking at render time (not storing
  rewritten text) keeps the stored reply exactly as the model wrote it.
- **Not chosen:** multi-file or whole-repository context (needs the registry and index of PW-22), and
  attaching saved source lessons (they already carry their own validated citations).

## ADR-039 — Debugging assistant: deterministic decode first, AI second, nothing stored (PW-20)
- **Decode without AI.** Fault-register bits, EXC_RETURN and oops anatomy are fixed facts, so a pure
  decoder (`crash-decode.ts`) states them exactly and works when AI is off. The AI gets the decoded facts
  and is told not to contradict them; it adds candidate causes (each with quoted evidence) and steps.
- **Lessons, not free links.** Decoder findings point at named lesson sections (a unit test checks each
  heading exists); the AI may only return slugs from an allowed list, and others are dropped.
- **Untrusted input.** The dump is wrapped in `<dump>` tags and the system prompt says to ignore
  instructions inside it. Input is capped at 20 000 characters, which also caps the cost per call.
- **Nothing stored.** Crash dumps can reveal proprietary function names and addresses, and the app has
  no use for them later, so they live only in the request. Usage and cost are still recorded.
- **Not chosen:** symbolising addresses (needs an ELF/vmlinux upload and a toolchain on the server), and
  a chat-style flow (the tutor already exists; a structured result is easier to check).

## ADR-040 — AI feedback on drills and code suggests, the learner decides (PW-21)
- **Self-scores stay authoritative.** Readiness and drill history come from scores the learner saves.
  AI rubric feedback is stored separately (`drill_attempt.ai_feedback`) and shown as "AI suggests" per
  row, with a button that fills the suggestions in; nothing is saved until the learner saves. This
  keeps one source of truth, avoids readiness changing when a model changes, and still removes most of
  the effort of honest self-scoring.
- **Validated output.** Only rubric and follow-up ids from the drill are kept (first entry wins);
  scores are rounded and clamped to 0–2. Answers are fenced as untrusted text in the prompt.
- **Code review reviews a run, not the editor.** It reviews a stored submission with its test result,
  so the review matches what was tested. The prompt asks for the idea of a fix, not the full solution
  (the reference solution is already one click away and stays a deliberate choice). Line references
  outside the submitted code are dropped.
- **Not chosen:** an AI interviewer that asks its own follow-ups (the curated follow-ups with key points
  are checkable; free follow-ups are not), and automatic review on every run (cost).

## ADR-041 — Repository registry: one pinned index per repository, paths only (PW-22)
- **One row per owner/repo, one SHA.** A saved repository is indexed at exactly one commit, like every
  other view in the explorer, so search results always open at the indexed SHA. "Re-index" moves the
  pin; it never mixes commits.
- **Paths, not contents.** One `git/trees/<sha>?recursive=1` call returns every path and size, which is
  enough for find-by-name and costs one API request even for the Linux kernel (where GitHub truncates
  the tree; the app says so). Fetching every file for content search would take thousands of requests
  and a lot of storage on a 4 GB VPS; files are still fetched and cached one at a time when opened.
- **README without AI.** The opening paragraphs, with markup removed, describe a project well enough and
  cannot invent anything. An AI summary can be added later behind the same budget gate.
- **Not chosen yet:** multi-file source lessons (need a citation model across files and a selection UI
  spanning files) and content search; both are recorded as the rest of PW-22.

## ADR-042 — CodeMirror 6, not Monaco, for the exercise editor (PW-23)
- **Mobile first.** Monaco (VS Code's editor) does not support mobile browsers: touch selection and
  the on-screen keyboard are unreliable, and its own docs say so. The owner works from a phone.
  CodeMirror 6 was built for contenteditable and touch, and is the editor most mobile web IDEs use.
- **Weight.** Monaco is several MB and needs web workers (a CSP change). The CodeMirror modules used
  here are about 66 KB gzipped, loaded only on exercise pages with a dynamic import, and need neither
  eval nor workers, so the CSP is unchanged.
- **Fallback kept.** The textarea stays: it renders before the editor loads, takes over if loading
  fails, and can be chosen with "Plain text" (stored in localStorage), which also helps screen-reader
  users and anyone who prefers the native keyboard behaviour.
- **Accessibility.** Highlight colours are the lesson code-block palette (AA on `--code-bg`); the
  content element is focusable so the scrollable region is keyboard-reachable (axe).
- **Not chosen:** language-server features (completion, diagnostics). The runner's compiler output is
  the diagnostics; revisit if C++ labs (PW-24) make completion worthwhile.
- **The editor owns its document.** React state follows the editor, never the reverse, except on Reset (a
  `revision` prop). Copying the value back on every render could undo keystrokes typed since that render.

## ADR-043 — C++ exercises: a header included by the harness, C++20, no exceptions or RTTI (PW-24)
- **One translation unit.** The learner writes `solution.hpp` and `tests.cpp` includes it. Separate files, as in
  the C exercises, can't test templates or class definitions. It also lets the harness supply simulated
  hardware (`irq_save`, `bus_write`) before the include.
- **`-fno-exceptions -fno-rtti`** match the lessons and most firmware builds, so `throw` is a compile error here too.
- **C++20, not C++23.** `requires` makes "this must not compile" testable at run time, as an ordinary check.
  C++23's `std::expected` is left out on purpose: building a small one is an exercise.
- **The language is a column on `exercise`** (default `c`), read by the server from the database. The runner takes
  an optional `language` and rejects unknown values; without one it compiles C, as before.
- **Cost:** a larger runner image. The limits per job are unchanged.

## ADR-044 — Labs simulate hardware, kernels and interrupts in the harness (PW-25)
- **Host-testable logic.** Kernel, GIC, GPU and trace labs run as ordinary C against small models in the harness.
  They teach the logic (order of cleanup, grace periods, wrap-safe numbers), not the build environment; real
  modules need QEMU (PW-27).
- **Concurrency without threads.** The sandbox allows one process (`RLIMIT_NPROC`), and real races would make
  tests flaky. `fix-isr-races` makes every shared access a harness call and tries an interrupt after each one,
  so a race fails on every run.
- **Find-the-bug labs** start from plausible shipped code and a bug report. The starter still has to fail its checks
  without crashing: overruns land in a canary area the harness owns.

## ADR-045 — A syscall allowlist per program, not a container profile or gVisor (PW-26)
- **What was open.** Inside the hardened container a submitted program could still open sockets, signal the runner,
  exec other binaries and read `RUNNER_TOKEN` from `/proc/1/environ`. Tested, not assumed.
- **Why not a custom container profile.** It must allow what Node and gcc need, including sockets, fork and exec, so it
  could close none of the first three. A small launcher (`runner/confine.c`) applies the filter to the program only.
- **Allowlist, `EPERM`, fail closed.** Unknown syscalls are refused by default. `EPERM` instead of a kill gives the learner
  an ordinary error. If the filter can't be installed, the program isn't started.
- **exec** is allowed for one call, recognised by the randomised address of its path argument. A program that got past that
  would still be under the same filter.
- **The token:** `node` is installed without read permission, so the kernel marks the server non-dumpable.
- **Sanitizers are opt-in.** They change timing and memory use, and a normal run should stay close to a plain build.
  `-fstrict-flex-arrays=3` is needed, or UBSan skips the last array of a struct.
- **gVisor: not now.** It needs a runtime installed on the VPS (owner action) and memory the 4 GB host lacks. The remaining
  risk is a kernel bug reachable through about 50 basic syscalls, on a single-user system.

## ADR-046 — Studio diagrams are text with our own small layout, not Mermaid (PW-28)
- **Text, not a box editor.** On a phone, typing `Sensor -> MCU: SPI` is quicker than dragging boxes, and text can be
  stored, compared and sent to the AI review as it is.
- **Why not Mermaid.** It adds a large client bundle and produces an SVG string that has to be injected as HTML, which this
  project avoids. A Studio diagram needs boxes, links, labels and partitions; one pure module
  (`src/lib/learning/diagram.ts`) covers that and renders as React elements.
- **Layout:** layered from top to bottom, which suits a narrow screen; cycles are drawn with one link pointing up. Wide drawings
  scroll sideways at full text size instead of shrinking. The same text always gives the same drawing.
- **Mistakes don't block.** Bad lines are listed with their number, the rest is drawn, and the text is saved either way.
- **Limits:** 40 boxes, 80 links, 4000 characters. Groups are captions in the boxes, not frames around them.

## ADR-047 — Coding drills are measured where the answer is code (PW-30)
- **Only code-shaped drills run.** Seven of ten coding/DSA drills ask for functions. A code review and a comparison of data
  structures are better judged against the rubric, so they stay in words.
- **Score:** tests and rubric are half each of the main part (60 %); follow-ups stay at 40 %. The rubric still covers what tests
  can't see, such as `volatile`, ownership rules and complexity. A failed test caps the attempt at 65 %, below the 70 % pass, so
  readiness levels can't be earned with code that doesn't work. A crash or timeout counts as no checks passed.
- **Trying is free, submitting counts.** Tests can be run while the clock runs; the server runs the submitted code again and
  stores only that result.
- **Without the runner** the attempt is self-scored as before and says so. The tests can be run later, until the score is saved.
- **The model answer is the tested solution.** CI extracts the first C block of the displayed answer; there is no second copy.
- **Opaque types.** Where the learner designs the data structure (ring buffer), the tests give it zeroed memory and use only the
  functions, so different correct designs pass.

## ADR-048 — The story bank is private, and practice doesn't change readiness (PW-31)
- **No AI.** The stories are personal and may touch on employers. They stay in the app's database and are not sent to the
  model, unlike drill answers, where AI feedback is requested explicitly.
- **Hints, not scores.** The editor checks what can be checked mechanically: empty parts, "we" against "I", a result without a
  number, spoken length, balance. It doesn't grade the story.
- **Practice is separate from readiness.** Rehearsing one's own prepared stories is easier than a timed drill with hidden follow-ups;
  counting it would inflate the behavioural category. The drills remain the evidence.
- **Questions rotate:** the least-asked question comes first, so practice doesn't settle on a favourite.

## ADR-049 — Lessons over several files, and content search by folder (PW-22)
- **The selection lives in the URL.** Lines chosen in one file travel as `x=path:start-end` while the learner browses to the
  next one. No draft rows and no browser storage, and the back button works. Everything is validated again on the server.
- **One commit per lesson.** All excerpts come from the same SHA. While lines are being chosen, "re-index" is hidden, because it would
  change the commit.
- **Limits:** four excerpts and 400 lines in total, so the prompt stays affordable and the lesson readable.
- **Citations name their file.** A line number that is valid in one file may be wrong in another, so a citation counts only
  inside an excerpt of the file it names. The first excerpt keeps the old columns; the rest are in `more_excerpts`, so old
  lessons are unchanged.
- **Content search downloads as little as possible.** GitHub's code search needs a token and covers only the default branch, not a pinned
  commit. Whole-repository archives are too large for the VPS (Linux, Zephyr). So a search covers the folder being viewed,
  fetches at most 80 files that aren't cached yet, and reports "searched N of M". Repeating it covers more.
- **Honest results.** "No match so far" is shown until every file of the folder was searched. If GitHub refuses, the cached files are
  still searched and the reason is shown.
- **Literal and case-insensitive,** no regular expressions: a user-written pattern could take very long to run in Postgres.

## ADR-050 — "Download my data" is a one-way export
- **One JSON file, read from one database snapshot.** Lessons and exercises are named by slug, because serial ids mean nothing outside
  the database.
- **No import.** Merging a file into live progress raises conflicts that `pg_dump` and `pg_restore` don't have. The database
  backup (PW-03) stays the way to restore, and the card says so.
- **Nothing is left out by accident.** A unit test fails when a table is in neither the exported nor the excluded list. Excluded are
  sessions, login attempts, AI cost records, replay ids, cached GitHub files and curriculum text.

## ADR-051 — Independent work is built by two or three agents at once
- **A project skill, not a third-party framework.** `.claude/skills/parallel-batch` uses the built-in subagents, each in its own
  worktree. The orchestration plugins reviewed install hooks, servers or background processes, and none publishes independent evidence of
  saving tokens.
- **Limits:** two or three agents (four cores, one shared test database), separate files per agent, and only for items that don't depend on
  each other. Migrations, docs, registration and merging stay with the main session.
- **One verification on the combined tree.** Each agent runs only fast checks. `scripts/check-exercises.ts` tests exercises
  without a database.
- This buys time, not tokens: every agent reads the code for itself.

## ADR-052 — Three copied skills and three small hooks, no plugins
- **Skills are text files copied into the repo, unmodified and with their licences.** Every cloud session gets them, and they change only
  through a reviewed commit. Plugins update by themselves and can run code.

  | Skill | Source | Commit | Licence |
  |---|---|---|---|
  | `ponytail` | DietrichGebert/ponytail, `skills/ponytail` (5.4.0) | `c018488` | MIT |
  | `socratic-tutor` | janestreet/agent_skills | `45a7e47` | MIT |
  | `frontend-design` | anthropics/skills | `719bc4d` | Apache 2.0 |

- **Not the Ponytail plugin.** Its code was read (the cost board and the session importer only searched for network calls): nothing malicious, and
  its one network call is off by default. But it runs on every message and keeps a cost log that a cloud container loses.
- **The secret scan is a git hook,** so it covers every commit, whoever makes it. A Claude hook would have to guess commits from shell commands.
- **The finishing check runs once per state of the code.** A failure Claude can't fix is reported once and never loops.

## ADR-053 — The GitHub Actions key can only deploy this app
- **A forced command, not a shell.** The key's `authorized_keys` line has `restrict` and `command=…`, so sshd runs `ci-gate.sh`
  whatever the client sends. It accepts only `deploy <40-hex commit>`, and only commits on `main`. A leaked key can redeploy
  a commit of `main`, including an old one, and nothing else.
- **Still as root.** Deploying needs Docker, and Docker access is root access, so a separate user would add steps without adding protection.
- **What it doesn't cover:** `deploy.sh` comes from `main` and runs as root. Whoever can push to `main` and pass CI can change it, so
  branch protection (PW-05) matters.
- **The gate is a copy outside the repository,** so a deployed commit doesn't replace it. Changes to it need `setup-ci-key.sh` again.
- **The key is one base64 line.** The first deploy failed because the multi-line key did not survive being pasted.

## ADR-054 — Website design skills, copied like the others, and one MCP server
- **Same rule as ADR-052:** unmodified copies with their licences, pinned to a commit. The files and every network or process call in their
  scripts were checked: nothing malicious.

  | Skill | Source | Commit | Licence |
  |---|---|---|---|
  | `hallmark` | Nutlope/hallmark, `skills/hallmark` (2.0.0) | `04977e1` | MIT |
  | `unslop` | heydamir/unslop, `skills/unslop` | `7b01aa9` | CC BY 4.0 (keep the credit) |
  | `hairline-create`, `hairline-adopt` | lucasmarkes/hairline, `skills/` | `034f4bf` | MIT |
  | `astryx` | meta/astryx, `plugins/astryx/skills/astryx` | `5e4e8063` | MIT |

- **What the scripts can do:** Hallmark downloads photos from Wikimedia, and generates images only if `TOGETHER_API_KEY` is set (paid; not set).
  Its `install-hook.mjs` edits Claude settings and is not used. Hairline installs `playwright-core` into a cache folder for its visual check.
- **Astryx is not a dependency of this app.** The app keeps Tailwind; the skill is for new projects and installs its CLI there.
- **21st.dev is a remote MCP server,** so its tools can change without a commit here. `.mcp.json` holds only the URL. The API key belongs in the
  cloud environment's network secrets (header `x-api-key`), never in this public repo.
- **Skill files are kept out of the app build:** Tailwind, ESLint and Docker ignore them.

## ADR-055 — A merge into `main` deploys by itself
- **Owner's decision,** replacing the manual-only workflow of ADR-019. Deploy starts when the CI workflow succeeds for a push to `main`.
- **Pull requests and forks can't start it:** the run must be a push to this repository's `main`, and the server's gate accepts only
  commits on `main` (ADR-053).
- **Only the newest commit deploys.** If `main` moved on during CI, or an old CI run is repeated, the run is skipped, so the site
  never goes back by accident. The manual button can still deploy an older commit on purpose.
- **Protection is unchanged:** preflight, database backup, health check and automatic rollback. A rollback doesn't undo migrations;
  that needs the backup.
- **Risk:** whoever can push to `main` can now change production without another step, and `main` is not a protected branch (PW-05).

## ADR-056 — Password reset with a recovery code
- **Why not email:** the app has no mail service, and one user doesn't justify adding one. Settings creates a 128-bit recovery code,
  shown once; the sign-in page exchanges it for a new password. Creating a code needs the current password, so a stolen session can't
  take over the account.
- **Storage:** only scrypt hashes, in the one-row table `owner_credential`. The app can't write `app.env`, so a password set by a reset
  lives there and replaces `APP_PASSWORD_HASH`.
- **`app.env` stays the emergency route.** The row remembers which `APP_PASSWORD_HASH` it replaced and is ignored once that value changes.
- **A reset uses up the code and signs out every device.** Attempts are rate-limited per IP, separately from sign-in, so failed password
  guesses don't block the reset.
- **Left out:** a separate "change password" form; a reset with the code does the same job.

## ADR-057 — Four more website skill sets, copied like the others
- **Same rule as ADR-052 and ADR-054:** unmodified copies with their licences, pinned. Used only when the owner names them, because their
  descriptions are broad and would compete with `frontend-design`.

  | Skill | Source | Pinned at | Licence |
  |---|---|---|---|
  | `design-taste-frontend` | Leonxlnx/taste-skill, compact ZIP of release v2.6.0 | `7de35f0`, ZIP SHA-256 `9b7262eb…e67c02` | MIT |
  | `impeccable` | pbakaus/impeccable, `.claude/skills/impeccable` (4.13.21) | `4216d6b1` | Apache 2.0 |
  | `react-bits` | DavidHDev/react-bits, `skills/react-bits` | `7b3b7c29` | MIT + Commons Clause |
  | `gsap-*` (8 skills) | greensock/gsap-skills, `skills/` | `aed9cfd3` | MIT |

- **Taste Skill is the compact package (1.8 MB), not the full kit.** The full kit is 121 MB, which every cloud session would download, and it
  adds a Stop hook. The compact package has neither; its scripts run locally and start a browser to check a page.
- **Impeccable downloads and runs a program.** Its launcher fetches a 25–31 MB binary from the project's GitHub releases on first use and checks it
  against a SHA-256 in the copied files. The launcher was read; the binary was not audited. It also checks for updates daily
  (`IMPECCABLE_NO_UPDATE_CHECK=1` stops that, `IMPECCABLE_OFFLINE=1` stops all its requests). Its docs say usage data is sent only after a yes.
  Its edit hooks are not installed.
- **React Bits components are not copied here.** The skill fetches them from reactbits.dev when asked. They may be used inside an app, but the
  licence forbids redistributing them on their own, which matters in a public repo.
- **No new app dependencies.** Neither `gsap` nor any component was added.

## ADR-058 — Design audit fixes: unsaved Studio text stays on the device, fewer cards
- **Studio drafts:** every edit is written to `localStorage` (`fa-studio-<id>`) and removed once the server has it. A failed autosave retries
  every 10 seconds and when the connection returns; leaving the page saves at once. Sign-out clears drafts, as for quizzes and drills.
- **Limit:** a draft left on one device wins over newer text saved from another device. Acceptable for one user; add a timestamp check if it bites.
- **Grading a flashcard offline is not queued.** It shows an error and keeps the card. The outbox (ADR-033) covers quizzes, completion and notes.
- **Lists instead of cards:** Learn, Practice, More, Exercises and Studio use one divided list. Cards are for things you act on. Accent colour
  means an action, the current selection or "done"; section headings are plain sentence case; AI actions are named, without a sparkles icon.
- **The bookmark bar in a lesson is sticky,** because "Bookmark section" is only useful at the section being read.

## ADR-059 — Two Animaxxing skills for the interactive lessons
- **Same rule as ADR-057:** unmodified copies with their licence, pinned. Used when the owner names them, or for the interactive lessons.

  | Skill | Source | Pinned at | Licence |
  |---|---|---|---|
  | `animaxxing`, `gsap-nextjs` | johnpolacek/animaxxing-skills 0.39.0, `skills/` | `a2f86c9b` | MIT |

- **Why these two:** `animaxxing` has tested recipes for dragging, sorting, press feedback and counters, which the lessons need, and it keeps the
  app's own look. It relies on `gsap-nextjs` for start-up and clean-up. They are Markdown and YAML only: no scripts or hooks.
- **Single effects only.** Its "full treatment" animates everything on screen. In a lesson, motion must explain the idea.
- **Not added:** the other eight Animaxxing skills (other frameworks, WebGL, its own monochrome style); `iart-ai/web-animation-skills` (mostly
  repeats the GSAP skills); Remotion (renders video, while the lessons respond to taps and drags).
- **No new app dependencies** from the skills themselves; the lesson player adds `gsap` (ADR-060).

## ADR-060 — Interactive lesson player
- **One player, lessons as typed data** (`src/lib/play/`), at `/lessons/<slug>/play`. Films and memory pictures are drawn per lesson. Design:
  `docs/superpowers/specs/2026-12-29-lesson-player-design.md`.
- **The plan and Today open the player** while a scripted lesson is still to do. Completion is unchanged: only the lesson check or the manual
  button completes a lesson.
- **Own route group, `(play)`:** full screen without the tab bar, still behind `requireSession()`.
- **The place is kept in `localStorage`** (`fa-play-<slug>`, cleared on sign-out). Limit: it doesn't follow you to another device.
- **`gsap` 3.15.1 is a dependency,** imported only by the player's films. It is under GSAP's standard no-charge licence, not an open-source one.
  It is bundled because the content security policy blocks CDNs.
- **Reduced motion:** films become pictures you step through.
- **Files in `play/scenes/` can't use Next.js route file names** such as `layout.tsx` or `page.tsx`: `next build` treats them as routes.

## ADR-061 — Every interactive lesson passes a cold read
- **Why:** the owner got lost on two screens of "Four slots, no lock" that had passed every test and review. Those checks asked if the lesson is
  correct and fits the screen, never if a newcomer can follow it.
- **A reader in its own `claude -p` process** gets only the lesson's pictures, in order, and must point to where each idea was explained and seen
  working before it's needed. Subagents can't do this: they inherit the conversation. Skill: `.claude/skills/cold-read/`.
- **Proof:** on the old lesson, three of three readers called exactly the owner's two screens `lost`. A plain "is it clear for a beginner?" review
  called the first of them clear.
- **No PR while a screen is `lost`.** `slowed` screens are improved when it's cheap, otherwise listed in the PR.
- **The play tests take the pictures** (`LESSON_SHOTS`), so a new lesson needs no extra setup.
- **Limits:** it runs on the Claude account, not in CI, takes about 3 minutes per round, and counts towards the account's usage limit, so only changed lessons are read. It's a stand-in: when the owner gets lost, the owner is right.

## ADR-062 — No lost work, days that start at midnight in India, stricter sign-in
- **A sign-in attempt is stored as failed before the password is checked** and marked successful after, so attempts sent at the same time count
  each other. A refused attempt isn't stored, so the block still ends 15 minutes after the failures. Same limit for the recovery code.
- **The page to open after sign-in is resolved like a browser does it** before it is accepted, instead of only looking at its first characters.
- **Exercise code the server doesn't have yet is kept on the device** (`fa-exercise-<slug>`, cleared on sign-out), like drills and Studio, and a
  failed autosave is repeated every 10 seconds. Limit: this copy wins over newer code from another device.
- **An offline change is never rejected for its time.** The device deletes rejected changes, so a wrong phone clock used to delete notes.
- **A day starts at midnight in India,** for XP, streaks and the plan. A constant, not a setting: there is one learner, and India has no daylight
  saving. Days recorded before this change keep their UTC date. The monthly AI budget stays in UTC.
- **A quiz attempt, its XP and the lesson's completion are saved together** or not at all.

## ADR-063 — CI runs the interactive-lesson tests next to the other browser tests
- **Why:** each lesson adds a play test and two accessibility sweeps. The browser tests took 10 of the 13 minutes with 19 lessons, and the job stops
  after 25.
- **Two groups at the same time, on one machine:** `tests/e2e/play*` with three workers, and everything else one by one as before. Each group has its
  own server, port and database, because the other specs share state (ADR-036). The lesson tests don't depend on each other.
- **Not Playwright's `--shard`:** it put all whole-lesson tests in the same part. A second CI job would repeat the setup and need another machine.
- **Limit:** three workers is the most one server takes, because more sign-ins at once hit the sign-in limit (ADR-062).
