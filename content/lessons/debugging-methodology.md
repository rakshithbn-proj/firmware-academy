## The idea

Experienced engineers don't debug faster because they guess better. They debug faster because they run
a disciplined loop and refuse to skip steps:

1. **Reproduce.** Make it happen on demand, or at least measure how often it happens.
2. **Characterise.** Record what always holds when it fails, and what never does: build, board, temperature,
   load, uptime, input.
3. **Hypothesise.** State a specific, falsifiable cause: "the DMA completion races the buffer reuse",
   not "something with DMA".
4. **Predict and test.** "If that's right, then X will happen when I do Y." Run the experiment that best
   splits the remaining hypotheses, not the easiest one.
5. **Record.** Keep an evidence log: time, experiment, result, conclusion. Unrecorded experiments get
   repeated, and contradictory evidence gets forgotten.
6. **Fix the cause, prove the fix, and explain the escape.**

The skill is choosing experiments that cut the search space in half, and noticing when evidence
contradicts your favourite theory.

## Why it matters

Every senior firmware interview includes "tell me about the hardest bug you've found" and a live
"here's a symptom, what do you do?" question. Interviewers are not grading the bug; they're grading
the method: did you reproduce, reduce and measure, or flail? In safety-critical work, the root-cause
analysis also feeds problem reports, the change impact analysis and sometimes the certification
authority. "We changed something and it went away" is not an answer there.

## Reduce by bisection

Bisection works on any ordered axis. Each test halves the remaining range, so 1,000 candidates need only
about 10 tests.

| Axis | How to bisect |
|---|---|
| **Code history** | `git bisect run` between a known-good and a known-bad commit |
| **Code content** | delete or stub half the suspect code path, or disable half the features with configuration flags |
| **Configuration** | half the Kconfig changes, device-tree properties, compiler flags (`-O2` vs `-O0`, LTO) |
| **Hardware** | swap boards, units and harnesses; good unit plus bad firmware vs bad unit plus good firmware |
| **Time and data** | which log line is the last good one; replay half of a captured input stream |

A real run, made for this lesson: a 101-commit history with one bad change in the middle, and a test
script that builds and runs a check (exit code 0 = good, 1 = bad, **125 = cannot test, skip**):

```text
$ git bisect start HEAD HEAD~100
$ git bisect run ./test.sh
Bisecting: 24 revisions left to test after this (roughly 5 steps)
...
1beba53e8e4b1bb0c76963bdd3b6ffb000b3302f is the first bad commit
    refactor: tidy loop bounds (change 73)
```

It took **7 test runs** for 100 commits (⌈log₂ 100⌉ = 7). The "refactor" had changed `i < N` to `i < N - 1`
in a filter loop. Bisection works because the test is automatic and binary. For an intermittent failure,
make the test run the scenario enough times to be confident: if it fails 1 time in 20, then 100 clean runs
give about 99.4 % confidence the build is good (0.95¹⁰⁰ ≈ 0.6 %).

## Instrument without hiding the bug

Instrumentation changes timing. A blocking `printf` over a UART at 115,200 baud sends one character per
86.8 µs (10 bits each), so a 30-character line takes **2.6 ms**. That is long enough to hide a race, miss a
deadline or trip a watchdog. When adding a print makes the bug vanish, that is evidence: the bug is
timing-dependent.

Use a **trace buffer** instead: fixed-size binary records, no formatting, no locks, no system calls, and
decode offline.

```c
struct trace_rec { uint32_t ts; uint16_t id; uint16_t arg; };

#define TRACE_LEN 4096                               /* power of two */
static struct trace_rec trace_buf[TRACE_LEN];
static atomic_uint trace_idx;
```

```c
static inline void trace(uint16_t id, uint16_t arg) {
    unsigned i = atomic_fetch_add_explicit(&trace_idx, 1, memory_order_relaxed);
    struct trace_rec *r = &trace_buf[i & (TRACE_LEN - 1)];   /* overwrite oldest */
    r->ts = now_cycles();
    r->id = id;
    r->arg = arg;
}
```

Measured on the build VM (4-vCPU Xeon at 2.3 GHz, 1 million events):

| Method | Cost per event |
|---|---|
| trace ring | 28–34 ns, of which `clock_gettime` itself is 23–27 ns |
| `fprintf` to a buffered file | 107–154 ns |
| `fprintf` + `fflush` (one `write` system call each) | 218–245 ns |
| blocking UART print at 115,200 baud, 30 characters | ≈ 2,600,000 ns |

On a microcontroller, take the timestamp from a free-running cycle counter (`DWT->CYCCNT` on
Cortex-M3/M4/M7), and the trace call costs a handful of cycles. Even cheaper: **toggle a GPIO** at points
of interest and watch it on a logic analyser alongside the bus signals. That gives true hardware timing at
one store per marker. Keep the trace buffer in RAM that survives a warm reset (a `.noinit` section), and
a watchdog reset leaves you the last 4,096 events before the crash.

Other low-disturbance tools: hardware watchpoints (DWT comparators, or `watch` in GDB on a hardware
breakpoint unit), on-chip trace (ITM/SWO, ETM; see [Hardware/Software Co-Debugging: Scopes, Logic Analysers and Trace](/lessons/hw-sw-co-debugging#etm-what-the-core-actually-executed)), and Linux
`ftrace`/`trace_printk()`, which writes to a per-CPU ring buffer.

## Write the root cause down

A root-cause analysis separates three things:

- **Trigger:** what conditions exposed it ("a CAN bus-off during flash erase").
- **Defect:** the actual error in the design or code ("the erase routine disables interrupts for 40 ms,
  longer than the 25 ms watchdog window").
- **Escape:** why reviews and tests didn't catch it ("timing tests ran without bus traffic; no
  requirement bounded the interrupt-disable time").

The fix addresses the defect. A regression test reproduces the trigger. A process change closes the
escape: a new requirement, review checklist item or test. Ask "why" until you reach something you can
change. If the answer to "how do we know it's fixed?" is "it hasn't happened since", the job isn't
finished: show the reproduction failing before and passing after, ideally many times.

Common traps:

- **Fixing a symptom:** adding a delay, a retry or a bigger buffer until it goes away.
- **Confirmation bias:** running experiments that can only confirm your theory.
- **Changing two things at once.**
- **Trusting the log over the hardware:** the log is written by the same software that is failing.
- **Not checking the obvious:** is that the binary you think is running? Check the build ID or version
  string first.

## Debug this

*Scenario: a field unit resets about once a week. The reset-cause register says "watchdog". Adding
debug prints to the main loop stops the resets entirely for a month of testing.*

Method: the disappearance is the first clue. The prints changed timing, so suspect a timing-dependent
fault rather than a logic error. Replace the prints with a trace ring in `.noinit` RAM, logging task
entries and exits, ISR entries and the watchdog kick. Reproduce faster by stressing the suspected
conditions: maximum bus load, temperature, all features enabled. After the next reset, the surviving
trace shows the last 2 seconds. The flash-driver task entered an erase and never exited, while a
high-priority ISR fired continuously. The flash erase stalls instruction fetch from the same bank, and
the ISR's handler lives in that bank. The fix is to run the erase routine and that ISR from RAM. The
escape: the code review did not consider flash-bank stalls, and the test bench never combined erase with
maximum interrupt load.

## Interview answer

> **"Tell me about the hardest bug you've debugged."** *(A model answer: tell a real bug of your own in this shape.)*
> "A flight computer reset intermittently, about once in a hundred hours on the rig, and adding prints
> made it disappear, which told me it was timing-dependent. I replaced the prints with a binary trace
> buffer in no-init RAM, so the last few thousand events survived the watchdog reset. Then I made it
> reproducible by combining maximum bus load with the maintenance flash write, and got the rate up to
> once an hour. The trace showed an ISR stalled on a flash-bank read during erase. I moved the ISR and the
> erase routine to RAM, showed the reproduction failing before and passing 500 times after, and added a
> requirement and a timing test bounding interrupt latency during flash operations, because the real
> escape was that nothing specified it."

Structure: symptom → why it was hard → method (reproduce, reduce, instrument) → evidence → root cause →
fix and proof → escape and process change. Keep it to about two minutes, with specific numbers.

## References

- D. J. Agans, *Debugging: The 9 Indispensable Rules for Finding Even the Most Elusive Software and
  Hardware Problems*, AMACOM, 2002.
- A. Zeller, *Why Programs Fail: A Guide to Systematic Debugging*, 2nd ed., Morgan Kaufmann, 2009 (delta
  debugging).
- Git documentation: `git-bisect(1)`, "Bisect run".
- Arm, *Armv7-M Architecture Reference Manual* (DWT cycle counter and comparators; ITM).
- Linux kernel documentation: `Documentation/trace/ftrace.rst`.
