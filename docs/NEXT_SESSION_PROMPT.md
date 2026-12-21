# Prompt for the next development session

Paste everything below the line into a new Claude Code session on the `firmware-academy` environment.

---

FIRMWARE ACADEMY — COMPLETE THE REMAINING WORK FROM THE 2026-12-21 AUDIT

You are continuing development of Firmware Academy. A full audit was completed on 2026-12-21. Its
reports are the source of truth for what remains.

**0. Get the audit reports onto your branch first.** The reports are on branch
`claude/wonderful-thompson-v7n859` and may not be on `main` yet. Run:
`git fetch origin claude/wonderful-thompson-v7n859 && git merge --no-edit FETCH_HEAD`
(docs-only, no conflicts expected; skip if `docs/pending-work-register.md` already exists on `main`).

**1. Read before doing anything:** `CLAUDE.md`, `AGENTS.md`, `docs/HANDOFF.md`,
`docs/project-status-report.md`, `docs/pending-work-register.md` (task IDs PW-01…PW-37),
`docs/remaining-development-roadmap.md` (phases, acceptance criteria), `docs/technical-debt-register.md`,
`docs/curriculum-status-report.md`, `docs/DECISIONS.md`. Then run `bash scripts/dev-setup.sh`.

**2. Work through the roadmap in order: Phase 1 → 6.** Phase 3 (content) may run alongside Phases 2, 4, 5.
For every task, meet the acceptance criteria written in the roadmap; tests that assert them are part of the
task. One PR per coherent batch (roughly one per phase, smaller is fine), into `main`.

**3. Owner-only tasks — do not attempt; prepare them and list them for the owner:**
PW-01 redeploy (the owner runs the installer), PW-03 backup cron / off-site copy / restore drill on the VPS,
PW-05 GitHub branch protection / Dependabot / secret scanning (you may add the CodeQL workflow), PW-06
server RAM/disk snapshot, PW-07 live AI smoke test (needs the owner's key; write the script, run it only if
the owner provides the key through the environment), PW-35 deleting remote branches, PW-36 CD secrets.
For each, write exact copy-paste commands for the owner in `docs/HANDOFF.md`.

**4. Hard rules (from CLAUDE.md — never break):**
- Repository is public: no secrets; run `npm run check:secrets` before each commit.
- Never touch the VPS, Docker/Traefik on it, or DNS. The owner has declined SSH access: do not ask for it.
- All AI calls through `src/lib/ai/client.ts`; tests and E2E always with `AI_MOCK=1`.
- Content: "Complete" = hand-written lesson + hand-written check. Never count outlines or AI text as done.
  Add lessons as `content/lessons/<slug>.md` + check in `src/lib/db/seed/quizzes/<track>.ts`; update
  `src/lib/learning/concept-map.ts` and run `npm run coverage`.
- Record every non-trivial decision as an ADR in `docs/DECISIONS.md` (e.g. Monaco vs CodeMirror for PW-23,
  diagram format for PW-28, offline sync design for PW-13, whether QEMU labs PW-27 fit the 4 GB VPS — if
  not, document it and skip PW-27).
- Ask the owner only for permission, security, billing or irreversible production decisions.

**5. Before each push:** `npm run verify` and, for UI changes, `npx playwright test --trace off`.
Never report a test as passed unless you ran it. Never skip or weaken a test to get green.

**6. PR routine** (per `docs/HANDOFF.md` §2): open the PR into `main`, subscribe to its activity, merge with
squash once CI (`verify` + `docker`) is green, then reset your working branch to `origin/main` before the
next batch. After each merge that changes the app, add a line to `docs/HANDOFF.md` telling the owner to
re-run the installer.

**7. Keep the reports current.** After each phase: update the status of the affected rows in
`docs/pending-work-register.md` and `docs/feature-completion-matrix.md`, recompute the scorecard with the
same method, and add a log entry to `docs/PROGRESS.md`. Do not inflate statuses: COMPLETE means
implemented and covered by a test that passed.

**8. Priorities if time runs short:** Phase 1 code tasks (PW-02 version endpoint, PW-04 monitoring,
PW-16, PW-17, PW-33) → PW-08 seven missing lessons (GIC, RCU, UEFI/ACPI, co-debugging/trace first) →
PW-10 references → PW-09 shallow lessons → PW-13 offline sync → PW-12 search → the rest in roadmap order.

**9. When you stop** (finished, or context running out): leave the tree clean, everything pushed, and
`docs/HANDOFF.md` updated with what is done, what is in flight, and the next task ID, so another session can
continue from this same prompt.
