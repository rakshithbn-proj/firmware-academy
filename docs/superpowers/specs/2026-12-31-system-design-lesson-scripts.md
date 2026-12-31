# Lesson scripts: System design

Status: **not reviewed by the owner before building** (one PR per plan block, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | System architecture method | The brake that was late once | From the pedal to the brake in 50 ms | Three small changes, and nobody adds up again |
| 2 | System design interviews | The 45 minutes that ran out | A sensor in a field, two years on one battery | Five minutes left, and no word about failures |
| 3 | Autoland architecture | The plane that lands alone | The computers that land it | Two receivers on one antenna |
| 4 | Bootloaders and OTA | The update that went silent | One new program for 10,000 devices | Genuine, undamaged, and still broken |
| 5 | Low-power design | The sensor that died after four weeks | 220 mAh for two years | One forgotten resistor |

## 1. The brake that was late once (`system-architecture-method`)

1. Context. Words: requirement, stage, period.
2. Film, "Before the boxes": a vague wish, a number, the stages, a budget.
3. Film, "Just missed": why a stage can take its whole period plus its work.
4. Steps, "Add it up": five stages, 30 ms.
5. Activity, "What makes it faster?": as it is, faster code, starting at once.
6. Question: which number goes into the report? Needs: worst case is a sum, tests are luck (3, 4).
7. Film, "Same brake, one more trap": 20 ms, 20 ms, 8 ms: 59.
8. Question: one of 1000 was late. Needs: starting at once saves a period (5), the new sum (7).
9. Say it aloud: "How do you approach the design of a new embedded system?"

## 2. The 45 minutes that ran out (`embedded-system-design-interviews`)

1. Context. Words: requirement, budget, block diagram.
2. Film, "45 minutes": the parts of the round on one time line.
3. Activity, "Ask first": four questions, the answer and what it changes.
4. Steps, "One small calculation": two years on 2000 mAh.
5. Question: a radio that's always on. Needs: 0.114 mA against 10 mA (4).
6. Film, "Follow one value": the blocks, and one temperature through them.
7. Film, "Same sensor, one more trap": what goes wrong, and what the sensor does about it.
8. Question: ten minutes left. Needs: failures belong to the round (2, 7).
9. Say it aloud: "Design a sensor that runs for two years on one battery. How do you begin?"

## 3. The plane that lands alone (`autoland-architecture`)

1. Context. Words: autoland, pair.
2. Film, "Who notices?": one computer, a pair, and nobody to take over.
3. Film, "And then?": two pairs; one goes off, the other flies on.
4. Activity, "How often is it gone?": one, a pair, two pairs, with the limit.
5. Question: why pairs, if a pair is gone twice as often? Needs: a pair notices (2, 4).
6. Film, "The clever part": a planner that can't be proven, and a simple checker.
7. Film, "Same landing, one more trap": two receivers, one antenna.
8. Question: what do you change? Needs: what both shared (7).
9. Say it aloud: "Design a system that lands a plane when the pilot can't."

## 4. The update that went silent (`bootloaders-and-ota`)

1. Context. Words: flash, bootloader.
2. Film, "Two places": the new program goes where the old one isn't.
3. Activity, "Pull the plug": one place against two, at four moments.
4. Steps, "Look before you start": damaged, genuine, too old.
5. Question: a genuine old program with a hole. Needs: three checks (4).
6. Film, "Same update, one more trap": it starts, but can't be reached; then a trial start.
7. Question: when may it say "I'm fine"? Needs: the way back needs the radio (6).
8. Say it aloud: "How do you update devices that nobody can get to?"

## 5. The sensor that died after four weeks (`low-power-design`)

1. Context. Words: mAh, µA, sleep.
2. Film, "One second": 5 ms awake, 995 asleep, and the average.
3. Activity, "How often does it wake up?": always on, 1, 2 and 10 seconds.
4. Film, "How deep?": three ways to sleep, and what each forgets.
5. Question: which one? Needs: deeper forgets more (4).
6. Film, "Same battery, one more trap": a resistor that never sleeps.
7. Question: where do you look first? Needs: the sleep current decides (2, 6).
8. Say it aloud: "How do you make a device last two years on a small battery?"
