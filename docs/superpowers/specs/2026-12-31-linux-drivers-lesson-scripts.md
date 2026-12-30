# Lesson scripts: Linux drivers and DMA

Status: **not reviewed by the owner before building** (one PR per plan block, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Platform drivers | The driver that was never called | One fan controller | Its clock isn't there yet |
| 2 | Managed resources | The handler that outlived its clock | The fan's driver, being removed | A program still has its file open |
| 3 | Interrupt handling | The handler that fell asleep | One touch sensor on a slow bus | Its line stays on |
| 4 | DMA API | The packet with the old bytes | One packet buffer | The same buffer, used for receiving |
| 5 | IOMMU | The camera that stopped after one picture | One camera and its picture buffer | It writes past the end |
| 6 | Kernel locking | The read that waited for itself | One driver's `pending` bits | Two locks, two orders |
| 7 | Oops analysis | The crash that named its line | `cat` reading one device | Three reports in the log |

## 1. The driver that was never called (`platform-drivers`)

1. Context. Words: driver, probe, device tree.
2. Film, "Who calls probe": the device tree lists the fan, the driver lists its names, Linux compares and calls `probe`.
3. Steps, "What probe asks for": registers, interrupt, clock, all taken from the device tree.
4. Film, "Loaded, and silent": `acme,fan-v2` against `acme,fan`. No match, no call, no error.
5. Question: where do you look? Needs: nothing in `probe` runs without a match (4), the address is only used in `probe` (3).
6. Film, "Same fan, one more trap": the clock's driver hasn't started. "Not yet" goes back to Linux, which calls again later.
7. Question: what does `probe` do when the clock isn't there? Needs: Linux calls again after "not yet" (6).
8. Say it aloud: "Your driver loads, but probe is never called. What do you check?"

## 2. The handler that outlived its clock (`devm-managed-resources`)

1. Context. Words: clock, interrupt handler, remove.
2. Film, "Take, and give back": three things, taken in order and given back last first. `devm_` does it by itself.
3. Steps, "A probe without cleanup": an error halfway through.
4. Activity, "Remove the driver": two orders. An interrupt arrives after every step.
5. Question: where do you ask for the interrupt? Needs: the last one taken goes first (2), a handler needs everything it uses (4).
6. Film, "Same driver, one more trap": a program has the file open, the driver is removed, the memory is gone.
7. Question: which one may not be `devm_`? Needs: `devm_` ends with the driver, the open file doesn't (6).
8. Say it aloud: "What does devm do for you, and when is it wrong?"

## 3. The handler that fell asleep (`linux-interrupt-handling`)

1. Context. Words: handler, sleep, I²C.
2. Film, "Who may sleep": a program sleeps and another one runs; a handler has nothing to come back to.
3. Steps, "The line that slept": the I²C read in the handler, and the kernel's message.
4. Film, "Split it in two": the handler wakes a thread, the thread reads the sensor.
5. Question: which job must move to the thread? Needs: what sleeps (2, 3).
6. Film, "Same sensor, one more trap": the line stays on until somebody reads the sensor, so the thread never gets a turn.
7. Steps, "The whole request": `NULL`, the thread, `IRQF_ONESHOT`.
8. Question: when does the line open again? Needs: `IRQF_ONESHOT` (7).
9. Say it aloud: "How do you handle an interrupt from an I²C device?"

## 4. The packet with the old bytes (`linux-dma-api`)

1. Context. Words: DMA, cache, buffer.
2. Film, "Written, but not there": the CPU's bytes are still in the cache, the card reads memory.
3. Film, "Hand it over": map writes the cache back and gives the card's address, unmap takes the buffer back.
4. Steps, "In code".
5. Activity, "Whose buffer is it?": write, map, send, and write at the wrong moment.
6. Question: where does the time stamp go? Needs: a write after the map isn't sent (5).
7. Film, "Same buffer, one more trap": it stays mapped for receiving. The CPU reads its old copy until it takes the buffer back with a sync call.
8. Question: what do you do before you read? Needs: sync for the CPU (7).
9. Say it aloud: "Your driver works on a PC, but sends old data on an Arm board. Why?"

## 5. The camera that stopped after one picture (`iommu-and-dma-remapping`)

1. Context. Words: DMA, IOMMU, map.
2. Film, "The gate": an address from the camera is looked up; what isn't in the table is refused.
3. Activity, "Ask the gate": four addresses.
4. Steps, "Read the complaint": the log line.
5. Film, "The second picture": the driver took the buffer out of the table while the camera still used it.
6. Question: how do you fix it? Needs: the gate refuses what isn't in the table (2, 3), when the entry went (5).
7. Film, "Same camera, one more trap": the picture is longer than what was mapped.
8. Question: the log says `0xFFF02040`. What happened? Needs: the end of the buffer (3, 7).
9. Say it aloud: "Why do you put an IOMMU in front of a device?"

## 6. The read that waited for itself (`kernel-locking`)

1. Context. Words: core, lock, spinlock.
2. Film, "One at a time": two cores, one lock, a short wait.
3. Film, "On the same core": the handler interrupts the holder and waits for it.
4. Steps, "Lock, with interrupts off": `spin_lock_irqsave`.
5. Question: a second function takes the lock. How? Needs: any holder on that core can be interrupted (3, 4).
6. Film, "Same driver, one more trap": two locks, taken in two orders.
7. Question: how do you fix it? Needs: each holds what the other wants (6).
8. Say it aloud: "One core is at 100 % and a driver doesn't answer. What do you suspect?"

## 7. The crash that named its line (`oops-analysis`)

1. Context. Words: kernel, oops, module.
2. Film, "What just happened": `cat` asks, the driver writes through a pointer that is 0, the kernel reports, `cat` is gone, the system goes on.
3. Steps, "Read it from the top": address, access, function and offset, call trace.
4. Question: which line wrote? Needs: pointer 0 plus the field's place (2, 3).
5. Steps, "From the offset to the line": `faddr2line`.
6. Film, "Same crash, one more trap": the dead program still holds a lock, and more reports follow.
7. Question: three reports, which one first? Needs: later ones can be a result of the first (6).
8. Say it aloud: "Walk me through reading a kernel oops."

## Changed by the cold read (2026-12-31)

No `lost` screen in the first round. What slowed the readers, and what changed: registers, interrupt and clock get a few words where the fan's probe asks
for them; the touch request says up front that Linux brings its own small handler; the DMA code has a step for waiting until the card is done; the camera
question is now called "Fix the driver"; `flags` and `stats` are explained; and three spoken answers use only words the lesson has shown.

## What was checked

| Claim | Result |
|---|---|
| Matching on `compatible`, `-EPROBE_DEFER`, `dev_err_probe()` | From the written lesson |
| `devm_` gives back in reverse order, interrupt last, `kref` for memory behind an open file | From the written lesson |
| `NULL` handler needs `IRQF_ONESHOT`, and the line stays masked until the thread returns | From the written lesson |
| A 0.2 ms read | About 9 bytes at 400 kHz, computed |
| Map and sync, and why it works on a PC | From the written lesson. `DMA_API_DEBUG` is the kernel's own option name |
| The SMMU line: `F_TRANSLATION`, `sid`, `iova` | From the written lesson, broken into short lines, with the device renamed |
| `spin_lock_irqsave()` outside the handler, `spin_lock()` inside, lockdep | From the written lesson |
| The oops: `0002`, `+0xd/0x28`, `vfs_read`, `ksys_read`, `faddr2line` | From the written lesson, with the module renamed |
| All other addresses, reports 2 and 3, and the incidents | Invented |
