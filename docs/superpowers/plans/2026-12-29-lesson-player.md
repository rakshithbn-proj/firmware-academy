# Lesson player and lesson 1: build plan

**Goal:** `/lessons/integer-types-and-promotion/play` works end to end, opened from the 90-day plan.
**Spec:** `docs/superpowers/specs/2026-12-29-lesson-player-design.md`, scripts in `2026-12-29-week-1-lesson-scripts.md`.
**Built in one session on `claude/week-1-lesson-scripts`; stop after lesson 1 for the owner to try it.**

**Constraints:** app colours and fonts only; no typing; 44px targets; no sideways scroll at 360px; reduced motion; no database change;
`gsap` 3.15.1 only on player pages.

- [x] **1. Scripts and maths** (`src/lib/play/`): `types.ts` (screen kinds), `address.ts` (`bytesOf`, `joinBuggy`, `joinFixed`, `hex64`),
  `integer-types.ts` (the script), `index.ts` (`getPlayLesson(slug)`, `lessonHref(slug, done)`). Test: `tests/unit/play.test.ts`.
- [x] **2. Links:** `planView` uses `lessonHref`; `trackOfflinePages` adds player pages; "Play this lesson" on the lesson page; sign-out clears
  `fa-play-*`. Tests: `offline.test.ts`, `plan.test.ts` (integration).
- [x] **3. Player:** `src/app/(play)/lessons/[lesson]/play/` with its own layout (signed in, no tab bar): `player.tsx`, `screens.tsx`,
  `film.tsx`, `address-slider.tsx`. Test: `tests/e2e/play.spec.ts`.
- [x] **4. Verify:** lint, types, unit, integration, build, full E2E; look at every screen; ADR-060 and PROGRESS.

**Most likely to bite:** saved place beyond the last screen after a script gets shorter; storage blocked by the browser; leaving mid-film;
a lesson with no script; opening it offline.
