# Lesson scripts: GPU

Status: **not reviewed by the owner before building** (one PR per plan block, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Architecture overview | The first job after sleep | One job, sent when a laptop wakes | The firmware is loaded but not ready |
| 2 | SIMT and occupancy | The filter that did everything twice | One kernel on one picture | A debug counter costs two registers |
| 3 | Memory hierarchy | The red that cost eight times too much | One number out of every pixel | A column that sits in one bank |
| 4 | Performance analysis | The fast chip that had to wait | One loop, `y = a * x + y` | The copy takes 40 times longer |
| 5 | Command submission | The mouse that waited for the big job | One small screen job | The screen never lets go |
| 6 | Sync and recovery | The job that never said done | Job 88215 | The job number starts again at 0 |

## 1. The first job after sleep (`gpu-architecture-overview`)

1. Context. Words: job, firmware, doorbell.
2. Film, "The way of a job": driver, queue, doorbell, command processor, cores, done.
3. Activity, "Where is it stuck?": look at each station after waking.
4. Question: what's broken? Needs: who fetches the commands (2), what the stations show (3).
5. Film, "Where its program went": sleep cuts the power, the reset loads the firmware again.
6. Question: where do you repair it? Needs: boot loads, waking doesn't (5).
7. Film, "Same job, one more trap": the doorbell rings before the firmware is ready.
8. Question: how do you know that it's ready? Needs: it reports ready (7).
9. Say it aloud: "Describe a GPU from a firmware engineer's point of view."

## 2. The filter that did everything twice (`gpu-simt-and-occupancy`)

1. Context. Words: kernel, thread, warp.
2. Film, "All in step": one instruction for the whole warp, then an `if` that splits it.
3. Activity, "Who goes which way?": three conditions, and the turns each warp needs.
4. Question: what makes the filter faster? Needs: a warp takes both ways only if its threads disagree (3).
5. Film, "While one warp waits": memory is slow, so the core keeps many warps.
6. Activity, "How many fit?": registers per thread against warps on the core.
7. Question: why did the debug counter slow it down? Needs: registers decide how many warps fit, in steps (6).
8. Say it aloud: "What limits how many warps fit, and is more always better?"

## 3. The red that cost eight times too much (`gpu-memory-hierarchy`)

1. Context. Words: warp, sector, struct.
2. Film, "Never less than `0x20`": neighbours share a sector, our reds don't.
3. Activity, "How far apart?": distance against sectors and use.
4. Question: how should the picture lie in memory? Needs: neighbours share sectors (2, 3).
5. Film, "A place that's nearer": shared memory, about 30 clocks instead of 500.
6. Film, "Same red, one more trap": 32 banks, a row takes one turn, a column 32, and one extra column fixes it.
7. Question: which width? Needs: the width decides which bank the next row starts in (6).
8. Say it aloud: "What is coalescing, and how do you get it?"

## 4. The fast chip that had to wait (`gpu-performance-analysis`)

1. Context. Words: FLOP, bandwidth.
2. Film, "Two clocks": time to calculate against time to move the bytes. The longer one decides.
3. Activity, "Who waits for whom?": FLOPs per byte against the share of the peak.
4. Question: how do you make the loop faster? Needs: memory decides here (2, 3).
5. Film, "Same loop, one more trap": the lists have to cross PCIe first.
6. Steps, "Read the timeline".
7. Question: what do you change? Needs: the longest bar decides (6).
8. Say it aloud: "A kernel is slower than expected. How do you approach it?"

## 5. The mouse that waited for the big job (`gpu-command-submission`)

1. Context. Words: job, queue, scheduler.
2. Film, "One behind the other": 1 ms of work behind 250 ms.
3. Film, "A queue of its own": priority only counts when the GPU is free, so it needs preemption.
4. Activity, "Where may it stop?": three stopping points, the wait and what has to be saved.
5. Question: one piece of 100 ms. Needs: it can only stop between pieces (4).
6. Film, "Same screen, one more trap": a game fills the screen's queue, and the AI job starves.
7. Question: three equal programs. Needs: time slices (6).
8. Say it aloud: "How does a GPU share its time between programs?"

## 6. The job that never said done (`gpu-sync-and-recovery`)

1. Context. Words: fence, timeout, reset.
2. Film, "Every job has a number": the driver counts up, the GPU writes back the last finished one.
3. Steps, "Read the log".
4. Question: what happened to job 88215? Needs: the fence number (2, 3).
5. Film, "The bell before the letter": the doorbell overtakes the commands, and the barrier.
6. Activity, "How hard do you hit?": three resets, and who loses work.
7. Film, "Same number, one more trap": after `0xFFFFFFFF` comes 0.
8. Question: which comparison? Needs: subtract and look at the sign (7), one interrupt can stand for several jobs (2).
9. Say it aloud: "How is a GPU job sent and finished, and what if it hangs?"

## Changed by the cold read

Round 1 found two `lost` screens:

- Scheduling, "Where may it stop?": the pieces of a job first appeared in the question. The film before it now shows the job in pieces.
- Memory, "Say it aloud": it asked about coalescing, a word the lesson had never used. "How far apart?" now names it while showing it.

Also changed: the 33 ms film adds up (copy out was missing), the empty place at the end of a row is drawn, the rounding from 34 registers to 48 warps is
shown step by step, the log's decimal numbers stand next to their hex values, and the sample answers use only what was shown.

Round 2 found no `lost` screen. Its cheap `slowed` notes were fixed afterwards, and nobody has read those last changes. Left as they are: the "Watch for"
box needs a scroll in the memory lesson, and there is no extra picture for a fence that is one step behind.

## What was checked

Lint, types, build and all unit and database tests pass on Windows, except the C runner's test file, which needs Linux. Of 244 browser tests, 240 pass; the
other 4 run C code and need Linux too. After the last text changes, the six GPU play tests and their 360 px and accessibility sweeps were run again and pass.
Mouse times, the profiler's 85 %, the picture filter and the laptop story are invented examples.
