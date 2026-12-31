# Lesson scripts: Data structures and maths, and week 11

Status: **not reviewed by the owner before building** (one PR per plan block, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching, except the 1991 one in lesson 2.
Lessons 1 to 4 are the maths block, lesson 5 is week 11 (its own PR).

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Performance maths | The link that wasn't even full | One link, 950 messages a second | Ten times faster, and slower than before |
| 2 | Fixed and floating point | The clock that lost three hours | A tick every 0.1 s | Whole ticks, times a wrong 0.1 |
| 3 | Bit manipulation | The heater that went cold | One register, 0x31 | An interrupt between reading and writing |
| 4 | Kernel timers and workqueues | The alarm that wasn't allowed to wait | An answer within 500 ms | The driver goes, its work stays |
| 5 | Behavioural interviews | The story without an "I" | Devices that failed in the cold | "Tell me about a mistake" |

## 1. The link that wasn't even full (`performance-math`)

1. Context. Words: link, buffer.
2. Film, "How full is it?": bytes to bits, 1 ms per message, 1000 a second at most.
3. Film, "Why a queue forms": the same messages, evenly and in bunches.
4. Activity, "Fill it up": 50, 80, 90 and 95 %, and the time inside.
5. Steps, "How many are inside?": rate times time (Little's law).
6. Question: messages get lost. Needs: fuller means longer (4), rate times time (5).
7. Film, "Same link, one more trap": eight at a time, 20 ms per answer.
8. Question: how many at a time? Needs: rate times time (5, 7).
9. Say it aloud: "Your link is 95 % full, and everything is late. Why, and what do you do?"

## 2. The clock that lost three hours (`fixed-and-floating-point`)

1. Context. Words: tick, float.
2. Film, "0.1 doesn't fit": halves, quarters, eighths; the nearest float.
3. Film, "The steps get bigger": 24 bits, near 1 and near 300,000.
4. Activity, "How wrong is the clock?": a minute, an hour, a day, 100 hours.
5. Question: how do you repair it? Needs: whole numbers are exact, adding floats isn't (2, 3).
6. Film, "Another clock, one more trap": whole ticks times a cut-off 0.1 (Patriot, 1991).
7. Question: which line? Needs: 0.1 is never exact (2, 6).
8. Say it aloud: "You need a clock that runs for months. Float or fixed point? And why?"

## 3. The heater that went cold (`bit-manipulation`)

1. Context. Words: register, bit, hex.
2. Film, "Eight bits": 0x31, what `=` destroys, what `|=` keeps.
3. Activity, "One bit": set, clear, toggle, test.
4. Steps, "Three bits together": read, clear, insert, write.
5. Question: somebody leaves out the clearing. Needs: `|` never clears (2, 4).
6. Film, "Same heater, one more trap": an interrupt between reading and writing.
7. Question: how do you prevent it? Needs: three steps, and what comes between (6).
8. Say it aloud: "How do you change one field of a register and leave the rest alone?"

## 4. The alarm that wasn't allowed to wait (`kernel-timers-and-workqueues`)

1. Context. Words: driver, sleep, callback.
2. Film, "An alarm for 500 ms": set, cancelled, rings.
3. Film, "Where does it run?": in between, and it may not sleep.
4. Steps, "Pass it on": the timer queues, the worker resets.
5. Activity, "Four tools": timer, hrtimer, work, delayed work.
6. Question: once a second, over the slow bus. Needs: may it sleep? (3, 5).
7. Film, "Same driver, one more trap": it's removed while its work still waits.
8. Question: in which order do you stop? Needs: the timer starts the work (4, 7).
9. Say it aloud: "How do you do something later in a driver?"

## 5. The story without an "I" (`senior-behavioural-interviews`)

1. Context. Word: behavioural question.
2. Film, "What do they write down?": three sentences, an empty sheet.
3. Film, "Four parts": situation, task, action, result, and how long each takes.
4. Activity, "Vague or real?": four sentences of the same story, before and after.
5. Question: which sentence belongs in the action part? Needs: "I", and a decision (3, 4).
6. Film, "Same story, one more trap": "Tell me about a mistake."
7. Question: you disagreed with the hardware lead. Needs: your own part, no blame (6).
8. Say it aloud: "Tell me about a time a project was at risk."

## Facts checked against the written lessons

- Link: 2, 5, 10 and 20 ms are sending time / (1 - how full), for messages of mixed sizes (M/M/1). Equal sizes wait half as long (M/D/1).
- Clock: steps, drift and the 0.3125 are computed in the unit test. 1991: 0.34 s after 100 hours, 1676 m/s, more than 500 m (GAO/IMTEC-92-26).
- Heater: a set register or a short time without interrupts protects `|=`.
- Alarm: timer and hrtimer callbacks may not sleep, work items may. Sleeping there is a reported bug, a hang is one possible result.
  Stop order: `timer_shutdown_sync()`, then `cancel_work_sync()`.
- Story: 2 to 3 minutes, about 20 % situation and task, 60 % action, 20 % result and learning.
