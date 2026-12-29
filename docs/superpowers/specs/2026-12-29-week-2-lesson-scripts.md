# Week 2 lesson scripts: memory model and concurrency

Status: **approved by the owner on 2026-12-29** (titles, the one example, and the second trap of each lesson). **All five are
built.** Player and screen kinds: `2026-12-29-lesson-player-design.md`. The owner's rules at the top of `2026-12-29-week-1-lesson-scripts.md` apply
to every lesson here.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching, except
Mars Pathfinder in lesson 4, which is real.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Memory model and atomics | The flag that arrived first | One message and its "ready" flag | `volatile` on the flag doesn't fix it |
| 2 | Lock-free programming | Four slots, no lock | One ring of four jobs | A second producer takes the same slot |
| 3 | Coherence and barriers | The doorbell that rang too early | One job handed to the GPU | The GPU says "done", the driver reads an old result |
| 4 | Priority inversion | The urgent task that had to wait | Three tasks and one lock | A second lock, and two tasks wait forever |
| 5 | Concurrency bug debugging | The bug that hid when you looked | Two threads and one pool of buffers | The fix adds a lock, and the program hangs |

## Changed by the cold read (2026-12-29, ADR-061)

The owner got lost at the second trap of lesson 2. Every question now comes after a screen that shows its idea working. The outlines below are
the first versions:

- Lesson 2: the activity "Same ring, one more trap" is now a film of the lost job. "One step later" asks about the second gap, the film "Claim it
  first" shows the fix, and "Pick the order" asks only for the order of three known steps.
- Lesson 3: "Pick the fix" asks where the barrier goes, and "A barrier for reads" comes before "Read it in order".
- Lesson 4: the scheduler's first turn is shown, and the film "Lend it the priority" comes before its question.
- Lesson 5: "One thread at a time" shows a lock working before "Close the window".

## 1. The flag that arrived first (`memory-model-and-atomics`)

**Example:** a program on a computer with an Arm processor. Thread A, on core 0, has copied our image and writes a message for
thread B, on core 1: `len = 0x1000`, then `ready = 1`. The old `len`, from the last image, is `0x0200`. Thread B checks `ready` now and
then, and reads `len` once it's 1. (Never show B looping on a plain `ready`: GCC checks it once and loops forever.)

1. Context. Words: core, thread, flag.
2. Film, "The flag won the race": two cores with memory between them. A writes `len`, then `ready`. `ready` becomes visible first. B sees 1,
   reads `0x0200`, and shows only part of the image. The new `len` arrives a moment later.
3. Activity, "Be the memory": the two writes are waiting to become visible. Tap which one arrives first, and tap when B reads. Three outcomes are
   fine or merely early; one is the bug. Then switch on **release** and **acquire**: `ready` can't be picked before `len`.
4. Steps, "What the pair promises": the release store and the acquire load, line by line. Everything A wrote before the release is
   visible to B after the acquire that sees it. Say what acquire adds: B can't read `len` early, before it has seen `ready`.
5. Pick the fix: release store plus acquire load; wrong: a short sleep before `ready` (luck, no promise); wrong: set `ready` first.
6. Steps, "Same message, one more trap": a colleague made `ready` `volatile` instead. The compiler now does every access
   to `ready`, and nothing more: it promises nothing about `len`. And the Arm core
   gets two plain stores (`str`, `str`) and may show them in either order. With release, the second is `stlr`. The x86 laptop keeps stores
   in order, so the tests passed there.
7. Pick the review comment for the `volatile` version.
8. Say it aloud: "What's the difference between volatile and atomic?"

## 2. Four slots, no lock (`lock-free-programming`)

**Example:** you're the firmware on the GPU's small controller, which has **one core**. The driver sends jobs. An **interrupt handler** puts each
into a ring of four slots; the **worker** loop takes them out. `head` counts jobs added, `tail` counts jobs finished. Both only go up, and the slot is
`head & 3`. Full is `head - tail == 4`; empty is `head == tail`.

**Take care:** on one core the handler runs to the end before the worker continues. So "the handler publishes before it writes the slot" can't be
seen by the worker, and must not be the bug. What can happen is the handler landing in the middle of the worker.

1. Context, including why there's no lock: the handler would wait for a worker that can't run until the handler returns.
2. Activity, "Run the ring": two buttons, "Add a job" and "Take a job". Slots, `head` and `tail` update; a fifth add is refused; slots are
   reused in turn.
3. Film, "The slot given back too early": the ring is full. The worker does `tail + 1` first and then runs the job straight from its slot. An
   interrupt lands in between, sees room, and writes a new job into that slot. The old job is lost and the new one runs twice.
4. Steps: the worker's code in the right order, with `head` and `tail` in hex. Release on `tail` keeps the compiler from moving it up.
5. Pick the fix: run the job, then store `tail`; wrong: more slots (rarer, not gone); wrong: a lock in the handler (hangs).
6. Activity, "Same ring, one more trap": a second, more urgent handler also adds jobs. Choose where in the first handler's three lines it lands. In
   the window, both use the same slot and one job is lost.
   Both gaps lose a job: after reading `head`, and after writing the slot but before storing `head`.
7. Pick the fix: claim the slot with **compare-and-swap**, then fill it. The full check must be **inside** the retry loop: if the swap
   fails, the other handler added a job and the ring may be full now. Say why that's enough here (the worker can't run until both handlers
   return), and that with several cores each slot also needs its own "filled" mark. A ring per handler is a fine answer too, so don't offer it as wrong.
8. Say it aloud: "Design a queue between an interrupt handler and a task, without a lock."

## 3. The doorbell that rang too early (`coherence-and-barriers`)

**Example:** the Linux driver on an Arm machine. One job record in shared memory: `job->len = 0x1000` (it was `0x0200`). Then the driver
rings the GPU's **doorbell**, a register, with `writel_relaxed(1, doorbell)`. The GPU reads the record when it rings. The memory is coherent.
Lesson 1 has the same shape between two cores. Say in one line what's new: the other reader is a **device**, so the barrier is a different one.

1. Context. Words: job record, doorbell, cache.
2. Film, "The doorbell overtook the job": the new `len` is still waiting inside the core when the doorbell reaches the GPU. The GPU reads `0x0200`.
3. Activity, "Don't the caches agree?": the line holding our job, and two cores. Tap reads and writes; watch who has the only copy, a shared copy, a
   changed copy or none (MESI in plain words first, letters second). They always agree about **one** address. They promise nothing about the
   order of **two**.
4. Steps, "Put a barrier between": `writel()` on arm64 is `dma_wmb()` (`dmb oshst`), then the store. Line by line.
5. Pick the fix: `writel()`; wrong: `barrier()`, which only stops the compiler; wrong: read the doorbell back afterwards, which is too late.
6. Steps, "Same job, one more trap": the GPU writes the result `copied = 0x1000`, then `status = 1`. The driver checks `status`, then reads
   `copied`, and gets the old `0x0200`: the core had already loaded `copied` early.
7. Pick the fix: `dma_rmb()` between the two reads; wrong: "the `if` already orders them"; wrong: `volatile`/`READ_ONCE` alone.
8. Say it aloud: "A driver works on x86, but on Arm the GPU sometimes runs an old job. Why?"

## 4. The urgent task that had to wait (`priority-inversion`)

**Example:** GPU firmware with three tasks and one core. **Guard** (high) reads the temperature sensor and must finish waiting within 10 ms.
**Copy** (medium) moves our image and never touches the sensor. **Log** (low) also reads the sensor. One **lock** protects the sensor's bus.
Today that lock is a **binary semaphore**; say so before the fix screen (context or trace).

Timeline without inheritance: 0 ms Log takes the lock (it needs 3 ms with it). 1 ms Guard wakes, wants the lock, waits. 2 ms Copy wakes and runs for 12 ms.
14 ms Log continues. 15 ms Log releases, Guard gets the lock after waiting **14 ms**. With inheritance: Log is lifted to high at 1 ms, so Copy can't
interrupt it. 3 ms Log releases. Guard waited **2 ms**.

1. Context. Words: task, priority, lock.
2. Activity, "Be the scheduler": at each moment tap the task that runs. The rule is simple: the most urgent task that's **ready**. A wrong tap says why.
   Following the rule exactly still makes Guard miss its limit.
3. Steps, "Who was Guard waiting for?": the trace, line by line. Name it: **priority inversion**. It really happened to Mars Pathfinder in 1997
   (its lock was a mutex with priority inheritance switched off, not a semaphore).
4. Pick the fix: a mutex with priority inheritance; wrong: raise Guard's priority (it's already the highest); wrong: keep the binary semaphore and
   shorten Log's work (Copy can still land in the middle).
5. Film, "Lend it the priority": the same timeline with inheritance.
6. Film or activity, "Same tasks, one more trap": a second lock, for the flash memory. Log holds flash and wants the bus; Guard holds the bus and wants
   flash. **Deadlock**. Inheritance doesn't help.
7. Pick the fix: every task takes the locks in the same order; wrong: inheritance on both; wrong: raise Guard's priority
   (already the highest). Don't offer raising Log's as wrong: at Guard's level it would prevent this, which is the priority ceiling idea.
8. Say it aloud: "What is priority inversion, and how do you prevent it?"

## 5. The bug that hid when you looked (`concurrency-bug-debugging`)

**Example:** a program with two threads that draw images, and a pool of four buffers. `claim()` finds a free one (**check**), then marks it as taken
(**act**). Rarely, both threads get buffer 2 and one image has the other's pixels. Adding a print made it vanish.

1. Context. Words: thread, buffer pool, race.
2. Activity, "Make it happen": you choose which thread runs its next line. Find an order where both claim the same buffer.
3. Activity, "Make it happen often": put a delay inside the window and see how often it fails out of 10,000 tries. The measured numbers are in the
   written lesson: no delay 1 to 4, `sched_yield()` 47 to 272, a 100 µs delay 9,992 to 9,994. If a delay doesn't raise the rate, you guessed the wrong
   window. A print elsewhere can shift the timing and hide it.
4. Steps, "Let a tool find it": a shortened ThreadSanitizer report, line by line. It reports the race even in a run that came out right.
5. Pick the fix: check and act under one lock; wrong: a lock around the marking only; wrong: leave the print in.
6. Steps, "Same pool, one more trap": now it hangs. `claim()` holds `pool_lock` and calls `clear()`, which takes `pool_lock` too. The backtrace of a
   thread waiting for a lock **it already holds**. (Two locks in opposite order is lesson 4's trap; don't repeat it.)
7. Pick the fix: call `clear()` after releasing the lock, on the buffer that's now ours; wrong: give up after a while and try again (it
   waits for itself every time); wrong: remove the lock again. A recursive lock would stop this hang, so don't offer it as wrong.
8. Say it aloud: "How do you debug a race that shows up once a week?" The answer includes proving the fix with the delay still in.

## What was checked before building

GCC 13.3 at `-O2` through Compiler Explorer (arm64, x86-64 and 32-bit RISC-V), and the Linux v6.17 and FreeRTOS V11.1.0 sources:

| Claim | Result |
|---|---|
| Arm: plain and `volatile` flag give `str`, `str`; release gives `str`, `stlr`; acquire gives `ldar` | Confirmed |
| x86-64: plain, `volatile` and release all give two plain `mov` | Confirmed |
| `writel()` on arm64 puts `dma_wmb()` (`dmb oshst`) before the store; `writel_relaxed()` doesn't order it with normal memory | Confirmed in `io.h`, `barrier.h`, `memory-barriers.txt` |
| `barrier()` adds no instruction; the two loads of `status` and `copied` have only a branch between them | Confirmed |
| Ring, wrong order: `tail` is stored before the job runs | Confirmed when the job runs **from its slot** (`run(&slot[t & 3])`). With a plain one-word slot, GCC moves the read first and hides the bug, so don't show that version |
| FreeRTOS: mutexes have priority inheritance, binary semaphores don't | Confirmed in `semphr.h` |
