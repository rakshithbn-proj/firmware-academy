---
name: parallel-batch
description: Build a batch of independent work items (exercises, drills, lessons, separate features) with two or three subagents working at the same time, then integrate and verify once. Use when the owner asks to build several things quickly or in parallel. Not for one connected feature.
---

# Parallel batch

Parallel agents save time, not tokens. Use them only when the items don't depend on each other.

## 1. Split (main session)
- List the items and the files each one needs. Two items that edit the same file go to the same agent.
- Two or three agents at most: the container has 4 cores, and tests share one Postgres.
- One connected feature, or anything smaller than about 30 minutes of work: don't split, do it yourself.
- **Only the main session** touches: `src/lib/db/schema.ts`, `drizzle/`, `package.json`, index files that
  register content, `docs/`, `README.md`, shared test support, git branches, PRs.
- Create the shared stubs and wiring first (an empty exported array, the import that registers it) and commit them, so
  each agent only fills in its own file.

## 2. Brief each agent
Launch all of them in one message, each with `isolation: "worktree"`. Use a cheaper model where the
acceptance check is mechanical (an exercise whose solution must pass and whose starter must fail). A brief contains:
- the base commit (`git merge --ff-only <sha>` first if the worktree is older) and
  `ln -s /home/user/firmware-academy/node_modules node_modules`;
- its own scratch folder, made with `mktemp -d`: the session scratchpad is shared and agents overwrite each other's files there;
- the exact files it may create or edit, and one existing file to copy the style from;
- for an interactive lesson: the rules under "Write it so it passes" in `.claude/skills/cold-read/SKILL.md`;
- the acceptance check it must run, and what to report: what ran, what failed, what is unsure;
- the limits: commit locally on its own branch, no push, no PR, no docs, no database tests, no build, no Playwright, no secrets, no
  model names in files, AI only through `src/lib/ai/client.ts`.

Fast checks that are safe side by side: `npx tsc --noEmit`, `npx eslint <files>`, `npx vitest run --project unit <file>`,
`npx tsx scripts/check-exercises.ts <slug>...`.

## 3. Integrate (main session)
1. Read each agent's diff. A report is a claim, not evidence. Check technical facts, not only that tests pass.
2. Cherry-pick the commits onto the work branch, then remove the worktrees and their branches.
3. Run `npm run verify` and, for UI changes, Playwright, **once on the combined tree**. Database code
   written by an agent has not run before this point.
4. For interactive lessons, run the `cold-read` skill on the combined tree. No PR while a screen is `lost`.
5. Update the docs, then open one PR for the batch. Related small batches share a PR, because each PR waits 10 to 20 minutes for CI.

## 4. Report
Give the owner the elapsed time and the tokens each agent used, next to what was built. Suggest a new session for the next unrelated batch:
re-reading a long conversation is most of the token count.
