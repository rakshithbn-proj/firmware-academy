# Firmware Academy

My personal study app for cracking senior firmware interviews. It has one user (me), it's used mostly on
a phone, and time is short.

**Goal: the most interview improvement per minute.** Not a college course.

**Open it:** <https://learning.srv922449.hstgr.cloud> (install it from the browser menu to use it like an app)

**Target:** open to all five role families in the app (GPU firmware, Linux/BSP, SoC firmware, safety-critical,
robotics), in **three months**, by late March 2027. Set the app to **SoC firmware** for the shared core, and
switch when a real interview is booked.

## Current stage (23 December 2026)

| Area | Status |
|---|---|
| Lessons | ✅ All 136 written, each with a check |
| Interview concepts | ✅ 79 of 85 covered, 4 partial, 2 gaps (kernel modules in QEMU, running GPU code) |
| Practice | ✅ 67 drills, 43 coding exercises, 16 design scenarios, story bank, mock loops |
| Data download | ✅ **Settings → Download my data** saves one JSON file (a copy, it can't be restored) |
| Live site | ⏳ Updates by itself after every merge, once CI passes (first automatic run still to be confirmed) |
| AI features | ⏳ Built, but tested only with fake responses. Needs one live test with my API key |
| Backups | ⏳ A restore has never been tested on the server |
| 10-minute interviewer | ⬜ Planned, not built |

**The content is ready. The main job now is practising every day.**

## Rules

1. **Question first, lesson last.** Try to answer before reading anything.
2. **Read only what I got wrong.** Skip what I already know.
3. **Say answers out loud.** Interviews are spoken. Dictate with the phone keyboard's microphone.
4. **Let the app bring things back.** Clear due cards before starting anything new.
5. **Score honestly.** A follow-up I couldn't answer is a zero.

## Routine

| When | Time | What to do |
|---|---|---|
| Every day, phone | 15 min | **Home → Today**: clear due cards, then the next item on the list |
| Spare moment, phone | 5 min | **Review cards**, or a 5-minute **Design Studio** session |
| Twice a week, phone | 15–20 min | One short timed drill in **Practice → Interview readiness**, answered out loud |
| Weekend, desk | 45–90 min | One coding exercise typed out in full, plus a longer drill or a mock loop |

**One-time setup:** start the 90-day plan (**More → 90-day interview plan**), pick the target role, and set
the daily time to 15 minutes in **Settings**.

**When I miss something:** send the question to flashcards with one tap, read only that part of the lesson,
and try again another day.

## What's in it

| Need | Use | Contents |
|---|---|---|
| Know what to do now | Today list, 90-day plan | Fits a daily limit of 15 minutes to 2 hours |
| Remember it | Flashcards, revision queue, weak topics | Spaced repetition; missed questions come back |
| Practise interviews | Drills and mock loops | 67 drills in 12 categories, with hidden follow-ups and a readiness score per role |
| Practise coding | Exercises and coding drills | 43 exercises (37 C, 6 C++20) and 7 coding drills, run against real tests |
| Practise design | Design Studio | 16 scenarios at 5, 15, 45 or 60 minutes |
| Behavioural rounds | Story bank | My own STAR stories, practised against 24 questions |
| Look something up | Lessons and search | 136 lessons in 10 tracks, each with a check; downloadable for offline |
| Be taught step by step | Say "quiz me on …" in a Claude Code session on this repo | One question at a time, strict marking. Say "save state" to continue another day |
| Get unstuck | Tutor, debugging assistant, source explorer | Ask about a lesson, decode a crash log, read real firmware source |

The app works without AI. With an API key, AI feedback is limited by a monthly budget.

Coverage: [lessons](docs/CURRICULUM.md) · [interview concepts](docs/curriculum-coverage-matrix.md) ·
[how readiness is scored](docs/interview-readiness-framework.md)

## Next: the 10-minute interviewer (planned, not built)

One tap → a question from a weak area → answer out loud → one tough follow-up → a score, what was missed
and a strong 30-second answer → the question returns a few days later.

**Test for any new feature:** does it improve my interview answers in less time? If not, don't build it.

## Running it

**Update the live site:** merged changes go live by themselves once CI passes. If that fails, run this in the VPS terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/rakshithbn-proj/firmware-academy/main/deploy/install.sh | sudo bash
```

It backs up the database first and rolls back if the new version is unhealthy. To check which version is
live, open [`/api/version`](https://learning.srv922449.hstgr.cloud/api/version). Details:
[deploy/README.md](deploy/README.md).

**Run it for development:**

```bash
bash scripts/dev-setup.sh   # install, start Postgres, migrate, seed; prints the dev password
npm run dev                 # http://localhost:3000
npm run verify              # all checks except E2E; run before pushing
```

Coding exercises also need `node runner/server.mjs` running (see [docs/EXECUTION.md](docs/EXECUTION.md)).

**Where the content lives:**

| Content | Location |
|---|---|
| Tracks and lesson outlines | `src/lib/db/seed/curriculum/` |
| Lesson text | `content/lessons/<slug>.md` |
| Lesson checks | `src/lib/db/seed/quizzes/<track>.ts` |
| Coding exercises | `src/lib/db/seed/exercises-*.ts` |
| Interview drills | `src/lib/learning/drill-bank-*.ts` |
| Design scenarios | `src/lib/learning/design-scenarios*.ts` |

More: [architecture](docs/ARCHITECTURE.md) · [progress](docs/PROGRESS.md) ·
[decisions](docs/DECISIONS.md) · [guide for Claude](CLAUDE.md)

**This repository is public:** never commit passwords, API keys or personal interview stories.
