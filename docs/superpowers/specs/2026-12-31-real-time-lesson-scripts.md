# Lesson scripts: Real-time and WCET

Status: **not reviewed by the owner before building** (one PR per plan block, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Tasks and scheduling | The motor that jerked | One motor step, due every 1 ms | 1 ms rounds down to 0 ticks |
| 2 | Schedulability analysis | The report that was late on paper too | One task: 3 ms of work in every 12 | The interrupt nobody counted |
| 3 | Deterministic scheduling and WCET | The slot that was always long enough | One control step in its slot | A second core uses the same memory |
| 4 | ARINC 653 | The airspeed that was too old | One number between two programs | One write is missed |
| 5 | PREEMPT_RT | The arm that twitched | One loop, due every 1 ms | A piece of memory that has to come from disk |

## 1. The motor that jerked (`tasks-and-scheduling`)

1. Context. Words: task, priority, scheduler.
2. Film, "One after the other": one loop makes the motor wait for the display. Two tasks don't.
3. Activity, "Who goes first?": three orders, and how long the motor step waits.
4. Question: where does the safety log go? Needs: shorter time first, and what a task on top does to the motor (3).
5. Film, "It still jerks": the display's driver switches interrupts off for 3 ms.
6. Question: who may switch interrupts off? Needs: as long as they're off, nobody wakes the motor (5).
7. Film, "Same motor, one more trap": 100 ticks a second turn 1 ms into 0 ticks.
8. Question: what do you do? Needs: ticks are the smallest step (7), display on top makes it jerk (3).
9. Say it aloud: "How does an RTOS decide what runs, and how do you keep it predictable?"

## 2. The report that was late on paper too (`rt-schedulability-analysis`)

1. Context. Words: period, deadline, worst case.
2. Film, "All at once": 12 ms of three tasks that start together. Report is done at 10.
3. Activity, "Who goes first?": three orders. With Report first, Sensor is late.
4. Steps, "Work it out on paper": 3, 6, 7, 9, 10, 10.
5. Question: a day of tests never took longer than 8 ms. Needs: together is the worst case (2).
6. Film, "Same report, one more trap": the CAN interrupt needs time too.
7. Question: what helps? Needs: Report first makes Sensor late (3), the CPU isn't full and Report is still late (6).
8. Say it aloud: "How do you know that your tasks meet their deadlines?"

## 3. The slot that was always long enough (`deterministic-scheduling-wcet`)

1. Context. Words: slot, cache, worst case.
2. Film, "A timetable": four slots, always the same, and what happens if a job is longer than its slot.
3. Steps, "The timetable in C".
4. Activity, "How long does it take?": three measurements of the same step.
5. Question: how long is the slot? Needs: the slowest run changes from test to test (4).
6. Film, "Same step, one more trap": the log job moves to a second core and uses the same memory.
7. Question: what helps? Needs: both run at the same time and share the memory (6).
8. Say it aloud: "How do you find the worst-case time, and what changes with several cores?"

## 4. The airspeed that was too old (`arinc-653-partitioning`)

1. Context. Words: partition, window, frame.
2. Film, "Everyone has a window": three programs, and one that hangs.
3. Activity, "Does it get enough?": 6 ms in every 20 ms, with three ways to cut the windows.
4. Question: a radio that needs 2 ms in every 10. Needs: it counts per period, not per frame (3).
5. Film, "The way of the airspeed": a port, the newest value, its age.
6. Film, "Same airspeed, one more trap": one write is missed.
7. Question: what do you repair? Needs: navigation was on time, the write was missing (6).
8. Say it aloud: "What does ARINC 653 give you?"

## 5. The arm that twitched (`preempt-rt-latency`)

1. Context. Words: kernel, latency, thread.
2. Film, "Nearly always on time": the kernel is busy and can't be interrupted.
3. Steps, "Read the measurement": cyclictest, from the written lesson.
4. Question: is a short test enough? Needs: only the maximum counts, and rare ones take time to show (3).
5. Film, "What PREEMPT_RT changes": the kernel can be interrupted, and interrupt handlers get a priority.
6. Activity, "Who goes first?": loop, sensor and network.
7. Film, "Same arm, one more trap": a piece of the program isn't in memory.
8. Question: where do you log? Needs: the loop must never wait for a disk or for memory (7).
9. Say it aloud: "How do you make Linux fit for a 1 ms control loop?"

## Changed by the cold read

Round 1 found three `lost` screens, all of the same kind: the question was the first place where the idea appeared.

- Tasks, "Who may switch them off?": the times of the three places were missing. They're in the options now.
- ARINC 653, "Does it get enough?": the film before it now checks each half of the frame by itself.
- PREEMPT_RT, "Who goes first?": the film before it now shows the loop waiting for the sensor's handler, which waits for the network.

Also changed: the display is frozen from the moment the tick rate changes, the calculation says where each guess comes from, and the 15 ms are added up.

Round 2 found no `lost` screen. Its cheap `slowed` notes were fixed afterwards, and nobody has read those last changes. Left as it is: the picture with
CAN ends at 12 ms and doesn't draw the 15.

## What was checked

| Claim | Result |
|---|---|
| Motor first: 1, 3 and 10 ms. Sensor first: 2, 3 and 10. Report first: 3, 4 and 7 | `report-model.ts`, unit test |
| 12 ms with CAN, 15 with late starts, 9 with a shorter Sensor | The same, and the written lesson |
| 93 % busy | 1/4 + 2/6 + 3/12 + 1/10 |
| 26, 125, 144, 249 and 413 µs, 1.7 times as slow | Measurements in the written lesson. The 700 µs are 413 × 1.7 |
| The 40 ms frame, 15 ms limit and 20 ms age | From the written lesson |
| The `cyclictest` numbers | From the written lesson, shortened |
| 1 ms at 100 ticks a second is 0 ticks | FreeRTOS's `pdMS_TO_TICKS`, integer division |
| Motor and display times, the 3 ms for a flash page, the 500 µs slot and limit, the 0.2 ms step | Invented |
