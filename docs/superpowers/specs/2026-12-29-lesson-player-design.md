# Lesson player: design

Status: **approved by the owner on 2026-12-29.** Scripts: `2026-12-29-week-1-lesson-scripts.md` (approved 2026-12-29).

## Why

The written lessons lose the owner within two minutes. The player teaches the same topic in about five minutes of short,
hands-on screens, opened from the 90-day plan. **It works if** the owner opens it on 4 or more days in the first week.

**Not in this version:** weeks 2 to 13, automatic lesson building, sound, video files, typing, streaks or points, AI calls.

## What you'll see

```text
┌──────────────────────────┐
│ ✕   ▬▬▬▬▬▬▭▭▭▭   Context │  close, progress, context again
│                          │
│  Drag the buffer up.     │  one idea per screen
│                          │
│      [ activity ]        │
│                          │
│  "The top byte is now    │  what your choice did
│   0x80."                 │
│                          │
│ [ Back ]   [   Next    ] │  always within thumb reach
└──────────────────────────┘
```

- **Opening:** tapping one of these lessons in Today or the plan goes straight to the player. The normal lesson page gets a
  "Play this lesson" button at the top. Nothing changes for the other lessons.
- **Moving:** Back and Next buttons. No swiping between screens, because it would clash with dragging.
- **Getting stuck:** a wrong choice shows its result and lets you try again. Next always works, so you're never trapped.
- **Leaving:** you come back to the same screen, on the same phone or computer. "Start again" is on that screen.
- **Finishing:** the last screen offers the lesson check (the existing quiz) and the full written lesson. **Passing the check
  is still what ticks the lesson off in your plan.** Playing alone doesn't.
- **Look:** the app's own colours, fonts and buttons, following the phone's light or dark setting as the app does.

## Approaches

| | How | Trade-off |
|---|---|---|
| **A. One player, lessons as scripts (chosen)** | A lesson is a list of screens. Each screen names a type and gives its words and settings | More work for lesson 1; later lessons are mostly writing |
| B. A separate page per lesson | Like the demo | Quickest once, but every lesson repeats the work and the fixes |
| C. Activities inside the written lessons | Mix them into the Markdown | Keeps the long page that causes the problem, and needs a new Markdown tool |

I chose A because the aim is many lessons that are easy to produce.

## The parts

- **Shared screens:** context, film, step-by-step code, pick a fix, the same example with one more trap, say it aloud.
- **Four activities:**

| Activity | How it works | Used in |
|---|---|---|
| **Slide** | Move a slider, and the picture and values follow | Lesson 1 |
| **Sort** | Put each line in "keep" or "delete" | Lesson 2 |
| **Timeline** | Tap at the moment you choose | Lesson 3 |
| **Place** | Drag a piece to its spot, or tap the piece and then the spot | Lessons 3 and 4 |

- **Drawn per lesson:** the films and the memory pictures. This is the part that stays hand-made, and it keeps lessons from
  looking alike.

## How it's built

- **Page:** `/lessons/<slug>/play`, behind the same sign-in as every page. A lesson without a script shows "not found".
- **Scripts:** one typed file per lesson in `src/lib/play/`, plus a list of which lessons have one. The plan uses that list to
  choose its link.
- **Animation:** adds `gsap` (3.15.1) as a dependency, loaded only on player pages. Films need scenes that stop and wait for Next, replay and stills,
  which GSAP handles. It's free to use under GSAP's own licence, which isn't an open-source one. It ships with the app,
  because the app's security policy blocks outside scripts.
- **Your place** is kept in the browser (`fa-play-<slug>`), with no database change. **Limit:** it doesn't follow you to
  another device. Move it to the database if that becomes annoying.
- **Offline:** a lesson you've opened keeps working, and a track download includes its player pages.
- **Reduced motion:** films become still pictures you step through. Every drag also works by tapping and by keyboard.

## Checks

- **Unit:** every script opens with context, every "pick a fix" has exactly one right answer, every wrong answer has an
  explanation, and every script matches a real lesson.
- **Browser:** play each lesson to the end with right and wrong choices; leave and resume; open from Today; reach the lesson
  check; no sideways scrolling at 360 px; accessibility scan in light and dark.
- **Code claims:** already compiled; results are in the scripts file.

## Order of work

1. The player and **lesson 1**. **Stop, and the owner tries it on a phone.**
2. Fix what they find, then lessons 2, 3 and 4.
3. The owner uses all four for a week, then decides whether to continue.

Nothing goes live until the owner asks for the merge, because merging to `main` deploys.
