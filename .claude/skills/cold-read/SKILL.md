---
name: cold-read
description: Use when writing, changing or reviewing an interactive lesson (src/lib/play, play/scenes), before its PR is opened, and when a learner says they got lost, bored or clueless in a lesson.
---

# Cold read

Tests prove that a lesson is correct and fits the screen. Only a first-time reader shows whether it can be followed. **A lesson ships only when a
cold reader finds no `lost` screen.**

Asking "is this clear for a beginner?" doesn't work: an expert model says yes. The reader has to show, screen by screen, where each idea was
explained and seen working before the learner needs it.

## Write it so it passes

1. **Show, then ask.** A film, a stepped example or the learner's own guided taps show an idea working with the lesson's real values. Only a
   later screen asks about it.
2. **One new idea per screen.** A new actor, a new rule, code never seen run and a new kind of puzzle each count as one.
3. **Choices use only what was shown.** A wrong answer that needs an unknown function or keyword to rule out is a guess. Swap it for a wrong
   order or a wrong place of things the learner knows, and name the real function in the explanation.
4. **What changes stays in view** at 390x760, next to the words about it.
5. **One name per thing,** also in the interview question: "a queue (our ring)".

In the outline, give every question a line `Needs: <idea> (shown on screen N)`. An idea without a screen number means a screen is missing.

## Run it

```bash
npm run build   # with the database from scripts/dev-setup.sh running
CI=1 LESSON_SHOTS="$PWD/test-results/shots" npx playwright test play --project=mobile-chromium --grep "play (the|lesson|week)" --workers=3 --fully-parallel
node .claude/skills/cold-read/read.mjs test-results/shots [lesson-slug...]
```

The lesson's own play test takes the pictures, one per tap, so a new lesson needs nothing extra: its test title starts with "play the", "play
lesson" or "play week". It taps the wrong choices before the right one. Keep it at three workers: sign-ins that run at the same time count against the limit of five (ADR-062). Playwright empties `test-results/` at the start of a run, so copy reports you want to keep.

`read.mjs` starts one reader per lesson, all at once, for about 3 minutes. Each is a separate `claude -p` process that sees only its pictures.
Readers count towards the owner's Claude usage limit, so name only
the lessons that changed. A round of all nine is a big part of a 5-hour limit. Reports land in `<shots>/reports/`. The script exits with 1 while any screen is `lost`.

**Never use a subagent as the reader.** It inherits this conversation, so it already knows the lesson and what the owner said about it. If
`claude -p` can't run, say in the report that no cold read was done.

## Use the result

- `lost`: fix the lesson, take new pictures, and run a **new** reader. Repeat until none is left.
- `slowed`: apply the reader's FIX when it's a small wording change. List the others in the PR.
- Read the evidence, not only the verdict. Readers differ by a screen or so, and a fix can break the screen after it.
- Change the lesson, not the reader. If `reader.md` has to change, prove it again on a lesson where a real learner got lost: three readers must
  all find that screen, and must not call the screens the learner followed `lost`.
- When the owner gets lost where the reader said `clear`, the owner is right: fix the lesson **and** the reader.
