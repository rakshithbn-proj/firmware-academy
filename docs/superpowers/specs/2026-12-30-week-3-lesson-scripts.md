# Week 3 lesson scripts: microarchitecture, caches and interrupts

Status: **not reviewed by the owner before building** (they asked on 2026-12-30 for the remaining weeks, one PR per week). Player and screen
kinds: `2026-12-29-lesson-player-design.md`. The owner's rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | CPU microarchitecture | The sort that made it faster | One loop that adds up bright pixels | The compiler had already fixed it |
| 2 | Caches and coherency | The message that stayed old | One receive buffer | The counter that shares its last line |
| 3 | Cache-aware programming | Two counters, one line | Two threads, each with its own counter | A stop flag that is only read |
| 4 | Interrupt latency | The alarm that had to wait | One power alarm with a 10 µs limit | A handler of equal priority |
| 5 | NVIC and ISRs | The handler that never let go | One serial port and its status bits | The priority 6 that became 0 |
| 6 | Exception levels and TrustZone | The request it trusted | One request to the secure world | The request changes after the check |

## 1. The sort that made it faster (`cpu-microarchitecture`)

1. Context. Words: pipeline, branch, guess.
2. Film, "Guess, and keep going": instructions overlap; the `if` is decided late, so the next ones start on a guess. Right: nothing lost. Wrong:
   thrown away.
3. Activity, "Watch it guess": eight pixels, mixed and then sorted. The rule on screen is "same as last time". Count the wrong guesses.
4. Question: brightest first. How fast is the loop? Needs: wrong guesses come where the answer changes (screen 3), and cost time (screen 2).
5. Steps, "No `if`, no guess": the mask, for one bright and one dark pixel.
6. Steps, "Same loop, one more trap": the mask goes into the release build and nothing changes. `-O2` had removed the branch already.
7. Question: few wrong guesses were counted. What now? Needs: what a wrong guess costs (2), that sorting and the mask only save guesses (3, 5),
   and the count (6).
8. Say it aloud: "Why does sorting an array make this loop faster?"

## 2. The message that stayed old (`caches-and-coherency`)

Say early what differs from "The doorbell that rang too early": there the caches agreed. This DMA engine writes to memory and doesn't look in the cache.

1. Context. Words: cache, line, DMA engine.
2. Film, "The answer it already had": the CPU has read the line; the engine writes memory; the CPU reads its old copy.
3. Activity, "Throw the copy away": CPU reads, message arrives, invalidate. The screen names the taps.
4. Question: where does the invalidate go? Needs: a read fills the cache, and stays old until an invalidate (3).
5. Film, "Same buffer, one more trap": `count` sits in the buffer's last line. A write stays in the cache; the invalidate throws it away.
6. Question: how do you save the counter? Needs: an invalidate takes the whole line (5).
7. Steps, "The whole receive": aligned buffer, invalidate before and after, and why before.
8. Steps, "Sending goes the other way": clean.
9. Say it aloud: "Your DMA receive buffer sometimes has old data on a Cortex-M7. What's going on?"

## 3. Two counters, one line (`cache-aware-programming`)

1. Context. Words: core, line, cache.
2. Film, "The line that couldn't stay": to write, a core needs the only copy, so the line moves on every add.
3. Activity, "Move the counter": add on either core, count the moves, with `b` at `0x1008` and then at `0x1040`.
4. Question: which address gives `b` its own line? Needs: a line is `0x40` bytes (1, 3) and what moving it does (3).
5. Steps, "Ask for a line each": `_Alignas(0x40)`.
6. Film, "Same counters, one more trap": a `stop` flag next to `a`. B only reads it, and still loses its copy on every add.
7. Question: where does `stop` go? Needs: a write takes every copy away (6); copies for reading can stay on both cores (6).
8. Say it aloud: "Two threads update different variables and it's slower than one thread. Why?"

## 4. The alarm that had to wait (`interrupt-latency`)

1. Context. Words: interrupt handler, latency, interrupts off.
2. Film, "Fast, and then not": 12 cycles (0.07 µs) on a quiet day; 18.07 µs when the logger has interrupts off.
3. Activity, "Move the alarm": a slider for the moment it arrives.
4. Question: what's the worst case? Needs: the wait is what's left of the closed part (3), plus the entry (2).
5. Steps, "Copy, open, then work".
6. Film, "Same alarm, one more trap": the fan handler has the same priority and runs for 15 µs.
7. Question: how does the alarm get in? Needs: equal doesn't interrupt equal, more urgent does (6).
8. Steps, "Add it up": the worst case after both fixes.
9. Say it aloud: "How do you find the worst-case latency of an interrupt?"

## 5. The handler that never let go (`nvic-and-isrs`)

1. Context. Words: serial port, status bits, interrupt handler.
2. Film, "Ring until answered": a bit in the status keeps the request on until the handler reads the byte.
3. Steps, "The handler, line by line": status `0x20`.
4. Film, "The bit nobody cleared": a byte lands between the two reads, status is `0x08`, and the handler starts again for ever.
5. Question: what must the handler do about `0x08`? Needs: a request stays on until its bit falls, and reading the byte clears it (2, 3, 4).
6. Steps, "Same handler, one more trap": priority 6 written straight into the register is stored as 0.
7. Question: which line gives the alarm priority 2? Needs: only the top four bits are kept, and the call shifts for you (6).
8. Say it aloud: "A board stops responding. The debugger always lands in the serial port's handler. What's going on?"

## 6. The request it trusted (`exception-levels-and-trustzone`)

1. Context. Words: Linux, secure world, monitor.
2. Film, "Up through the levels": EL0, EL1, EL3, and back down.
3. Film, "Two worlds": the bus refuses Linux at a secret address, and serves the secure service.
4. Film, "Asked to hurt itself": the service would write where Linux tells it to.
5. Steps, "The check that said yes": a good request, a bad address, then a length that wraps.
6. Question: which check holds? Needs: the sum wraps to a small number (5).
7. Film, "Same request, one more trap": Linux changes the length between the check and the use.
8. Question: how does the service protect itself? Needs: Linux can write the request at any time (7).
9. Say it aloud: "Explain exception levels and TrustZone."

## Changed by the cold read (2026-12-30)

- Lesson 5: the film now ends with someone clearing `0x08` by hand, before "Stop the storm" asks about it. The rule used to appear for the first
  time in the question.
- Lesson 6: the context says what TrustZone is. The interview question used the word, and the lesson never had.

## What was checked

| Claim | Result |
|---|---|
| GCC 13.3, x86-64: the test build's flags keep a jump on the pixel, and `-O2` works out the sum and keeps it with `cmovs` | Confirmed on Compiler Explorer |
| Times in lessons 1 and 3 (66, 13, 14 and 9 to 15 ms; 2.92 and 0.24 s) | From the written lessons' measurements |
| `0x80001000 + 0xFFFFFFFFFFFFF000` wraps to `0x80000000`, and `END - addr` is `0x3FFFF000` | Computed |
| STM32F4 serial port: `0x20` (RXNE), `0x08` (ORE); a byte that lands between the two reads leaves only `0x08` set, and `data` then still has the old byte | From the written lesson. Its code stored that old byte a second time; fixed |
| `NVIC_SetPriority(irq, 2 << 4)` with four priority bits stores `0x00` | `(0x20 << 4) & 0xFF` |
| The logger's 20 and 0.5 µs, and the fan's and radio's times | Invented |
