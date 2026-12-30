# Week 4 lesson scripts: debugging method

Status: **not reviewed by the owner before building** (one PR per week, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Debugging methodology | The print that hid the bug | One pump controller that resets | A test that only fails 1 time in 20 |
| 2 | Memory corruption | The number nobody changed | One variable, `gain` | The stack grows into it |
| 3 | HardFault analysis | The crash that left a note | One station's crash note | A write that fails later |
| 4 | Performance profiling | The slow part nobody suspected | One report program | It isn't working, it's waiting |

## 1. The print that hid the bug (`debugging-methodology`)

The bug is a lost wake-up: the loop looks for the sensor's answer, finds none, and goes to sleep. If the answer lands between the look and the
sleep, nothing wakes it, and the watchdog resets the program.

1. Context. Words: watchdog, answer, sleep.
2. Film, "One pass of the loop": ask, work, look, sleep, get woken, report to the watchdog.
3. Film, "The print that hid it": a 30-character print takes 2.6 ms, everything after it moves, and the resets stop. Then the other way: a few
   numbers in memory, which move nothing and survive the reset.
4. Steps, "The last thing it did": reading those numbers after a reset.
5. Activity, "Make it happen": move the answer's arrival. Only the gap between look and sleep resets. Then switch the fix on.
6. Question: what proves it's fixed? Needs: the failure can be made to happen every time (5), and it only came once a day (1).
7. Activity, "Which change did it?": halve 128 changes. Seven tests.
8. Film, "Same reset, one more trap": a test that fails 1 time in 20 mostly passes on a bad change.
9. Question: change 64 passes one run. What now? Needs: a pass proves little (8), and a wrong turn loses the bad half (7).
10. Say it aloud: "A bug disappears when you add a print. What do you do?"

## 2. The number nobody changed (`memory-corruption-debugging`)

1. Context. Words: buffer, address, debugger.
2. Film, "Nobody writes it": `gain` is 4, then 0. The only line that writes it runs once, at the start.
3. Steps, "Catch it in the act": a watchpoint stops the program at the write, and the call list names `on_message`.
4. Film, "The neighbour": 0x18 bytes into a buffer of 0x10.
5. Question: pick the fix. Needs: the length comes from the message (4), what lies behind the buffer (4).
6. Film, "Same gain, one more trap": the stack grows down into `gain`. Every line is correct.
7. Activity, "Paint the stack": call deeper, watch the paint go, down to 0 words and then into `gain`.
8. Question: no paint is left, and `gain` is still right. What now? Needs: what the last word of paint means (7).
9. Say it aloud: "A global variable changes at random. How do you find out why?"

## 3. The crash that left a note (`hardfault-analysis`)

On this chip nothing lives at address 0. Many chips do have memory there, and then this read doesn't crash. The lesson says so.

1. Context. Words: fault, pointer, address.
2. Film, "Where the field is": pointer + place of the field = address. Right, and then with a pointer of 0: fault, and the core writes a note.
3. Steps, "Read the note": kind (`0x8200`), address (`0x0000000C`), PC (`0x080031C4`).
4. Question: what was the pointer? Needs: address = pointer + `0x0C` (2), the note's address (3).
5. Steps, "From the number to the line": `addr2line`, the same build, and the reason for the 0.
6. Steps, "Keep the note, then restart": the handler.
7. Film, "Same station, one more trap": a write waits in a small buffer and fails three instructions later.
8. Question: kind `0x0400`, PC on an innocent line. Where do you look? Needs: a late fault points past the culprit (7).
9. Say it aloud: "A device in the field crashed with a HardFault. How do you find the cause?"

## 4. The slow part nobody suspected (`performance-profiling`)

1. Context. Words: function, sample, profile.
2. Film, "Look, again and again": a timer stops the program, notes the running function, and the piles grow.
3. Activity, "What could you win?": take a function away completely and see the time that's left.
4. Steps, "Why `strlen` is so busy": it's in the loop's condition. `0x800` bytes, `0x800` times.
5. Question: a new profile. What next? Needs: the widest pile is the most you can win (3).
6. Film, "Same program, one more trap": 200 ms on the clock, 27 ms of work. Samples only land on running code.
7. Question: what do you look at? Needs: the profile can't see waiting (6).
8. Say it aloud: "This program is slow. How do you find out why?"

## Changed by the cold read (2026-12-31)

No `lost` screen. Small fixes: the 20 runs in lesson 1 now really all pass in the picture, lesson 2 explains `backtrace`, lesson 3's handler shows each
number as it's saved, and lesson 4 does its sum in decimal too.

## What was checked

| Claim | Result |
|---|---|
| 30 characters at 115,200 baud take 2.6 ms | 30 × 10 bits / 115,200 |
| 128 changes need 7 tests | log₂ 128 |
| 1 in 20: 20 clean runs happen 36 % of the time on a bad change, 100 clean runs 0.6 % | 0.95²⁰ and 0.95¹⁰⁰ |
| `CFSR` bits: `0x0200` precise, `0x0400` late (imprecise), `0x8000` address valid | From the written lesson's bit table (9, 10, 15) |
| `0x800 × 0x800 = 0x400000` | Computed |
| 113, 57 and 27 ms and the shares in both profiles | From the written lesson's measurements |
| The pump's times, the 200 ms and the addresses in lesson 2 | Invented |
