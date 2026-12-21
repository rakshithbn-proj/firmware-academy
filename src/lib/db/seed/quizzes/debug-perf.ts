import type { QuizQuestion } from "../../schema";

export const debugPerfQuizzes: Record<string, QuizQuestion[]> = {

  "debugging-methodology": [
    {
      question: "You have a known-good release and a known-bad build 1,000 commits apart, and an automated pass/fail test. About how many test runs does `git bisect run` need?",
      choices: ["About 1,000", "About 100", "About 10", "About 2"],
      answerIndex: 2,
      explanation: "Each test halves the range: ⌈log₂ 1000⌉ = 10. In the lesson's real run, 100 commits took 7 tests.",
    },
    {
      question: "In a `git bisect run` script, what does exit code 125 mean?",
      choices: [
        "The commit is bad",
        "This commit cannot be tested (for example, it doesn't build), so skip it",
        "Stop bisecting immediately",
        "The commit is good",
      ],
      answerIndex: 1,
      explanation: "0 means good, 1–127 except 125 means bad, and 125 means skip. Without it, unrelated build breaks would be blamed as the bug.",
    },
    {
      question: "A firmware bug disappears when you add a blocking UART print to the suspect loop. What is the best conclusion and next step?",
      choices: [
        "The bug is fixed; ship it with the print",
        "The bug is timing-dependent; switch to low-overhead instrumentation, such as a binary trace ring or GPIO toggles, that doesn't change timing",
        "The UART driver is the cause",
        "The compiler is miscompiling the loop",
      ],
      answerIndex: 1,
      explanation: "A 30-character line at 115,200 baud takes about 2.6 ms. Its disappearance is evidence of a race or deadline problem, and the instrumentation must not perturb timing.",
    },
    {
      question: "A failure occurs in 1 of 20 runs of a test. How many consecutive clean runs give roughly 99 % confidence that a build is free of it?",
      choices: ["5", "20", "About 90–100", "1,000"],
      answerIndex: 2,
      explanation: "(0.95)ⁿ < 0.01 needs n ≈ 90. Bisecting intermittent bugs means each 'good' verdict must run the test many times.",
    },
    {
      question: "In a root-cause analysis, what is the 'escape'?",
      choices: [
        "The workaround applied in the field",
        "Why reviews and tests failed to catch the defect before release, which is what the process change must close",
        "The condition that triggered the failure",
        "The code change that fixed it",
      ],
      answerIndex: 1,
      explanation: "Separate trigger (conditions), defect (the actual error) and escape (why it got through). The fix addresses the defect, a regression test covers the trigger, and a process change closes the escape.",
    },
    {
      question: "Which is the weakest evidence that a bug is fixed?",
      choices: [
        "A reproduction that failed before and passes many times after the change",
        "It hasn't happened since the change was deployed",
        "A unit test that exercises the triggering input",
        "A trace showing the corrected ordering of events",
      ],
      answerIndex: 1,
      explanation: "Absence of a rare failure proves little. Demonstrate the failure, then demonstrate its absence under the same amplified conditions.",
    },
  ],

  "memory-corruption-debugging": [
    {
      question: "Firmware crashes inside free() itself. What does that signature point to?",
      choices: [
        "A bug in the C library's allocator",
        "Heap metadata corrupted earlier, by an overrun of a neighbouring block or a double free; the crash site is where the damage is noticed, not where it was done",
        "The heap is too small",
        "free() was called from an interrupt with interrupts enabled",
      ],
      answerIndex: 1,
      explanation: "Allocators trust their block headers. An overrun or a second free corrupts them, and the next malloc or free walks the damaged list. Find the writer with a watchpoint on the header, or run the logic under AddressSanitizer on the host.",
    },
    {
      question: "A Cortex-M HardFault log shows CFSR with INVSTATE set and a stacked PC that points into SRAM data. What is the most likely cause?",
      choices: [
        "A divide by zero",
        "A corrupted return address or function pointer, from a stack overflow or a stack buffer overrun",
        "The FPU was not enabled",
        "An unaligned access",
      ],
      answerIndex: 1,
      explanation: "INVSTATE means a branch to an address with the Thumb bit clear. A PC in data means the CPU 'returned' into garbage. Check stack high-water marks next.",
    },
    {
      question: "The log shows IMPRECISERR in the bus fault status. Why is the stacked PC not reliable, and what helps while debugging?",
      choices: [
        "The PC is always reliable",
        "The faulting store went through the write buffer, so the fault arrives after later instructions; setting DISDEFWBUF in ACTLR makes bus faults precise at a performance cost",
        "Imprecise faults come only from instruction fetches",
        "The MPU must be disabled",
      ],
      answerIndex: 1,
      explanation: "Buffered writes complete later. Disabling the write buffer while debugging makes the stacked PC point at the faulting store.",
    },
    {
      question: "What does a stack-painting high-water mark tell you, and what can't it tell you?",
      choices: [
        "It gives the guaranteed worst-case stack usage",
        "The deepest stack usage that actually occurred during testing, but not the worst case, which needs static stack analysis or a test that hits the worst path",
        "The heap usage",
        "Nothing useful on an RTOS",
      ],
      answerIndex: 1,
      explanation: "It measures what happened. Keep margin and complement it with `-fstack-usage` and a call-graph analysis, which recursion and function pointers complicate.",
    },
    {
      question: "Why run firmware logic, such as parsers and state machines, under AddressSanitizer on a PC?",
      choices: [
        "Because ASan runs on Cortex-M0",
        "It reports overflows and use-after-free at the faulting line, with allocation and free stacks; combined with fuzzing it reaches inputs that target tests miss",
        "It models DMA and peripherals exactly",
        "It replaces code review",
      ],
      answerIndex: 1,
      explanation: "Host builds give strong memory-safety checks cheaply. ASan doesn't model the target's peripherals or memory map, so it complements, rather than replaces, on-target checks.",
    },
    {
      question: "Which Armv8-M feature detects stack overflow without spending an MPU region?",
      choices: [
        "The SysTick timer",
        "The stack-limit registers MSPLIM and PSPLIM, which fault when the stack pointer goes below the limit",
        "The NVIC priority grouping",
        "The bit-banding region",
      ],
      answerIndex: 1,
      explanation: "On Armv7-M you use an MPU guard region at the bottom of each stack. Armv8-M (Cortex-M23/M33/M55) adds dedicated stack-limit registers.",
    },
  ],

  "concurrency-bug-debugging": [
    {
      question: "A check-then-act race fails about 3 times in 10,000 trials. What is the most effective way to confirm where the race window is?",
      choices: [
        "Run the trials overnight and hope",
        "Inject a delay (yield or sleep) between the check and the act; if the failure rate jumps towards 100 %, the hypothesis is confirmed",
        "Add more logging",
        "Lower the thread priority",
      ],
      answerIndex: 1,
      explanation: "In the lesson's measurement, a 100 µs sleep in the window raised the rate from 1–4 to about 9,993 per 10,000. If the rate doesn't change, the window is elsewhere.",
    },
    {
      question: "A bug fails with probability 1 in 3,000 per trial. Roughly how many clean trials give 95 % confidence that a fix works, without amplification?",
      choices: ["30", "300", "About 9,000", "3,000,000"],
      answerIndex: 2,
      explanation: "The rule of three: n ≈ 3/p. Testing against an amplified reproduction is far cheaper.",
    },
    {
      question: "ThreadSanitizer reports a lock-order inversion, but the program has never deadlocked. What should you do?",
      choices: [
        "Ignore it, since no deadlock happened",
        "Treat it as a real bug: two paths take the same locks in opposite orders, and some interleaving will deadlock; fix the lock order",
        "Disable TSan for that file",
        "Add a sleep between the two locks",
      ],
      answerIndex: 1,
      explanation: "TSan, like the kernel's lockdep, reasons about possible orderings, not just what happened in this run. The lesson's report came from a run where the paths never overlapped.",
    },
    {
      question: "A process hangs. All its threads are blocked in `pthread_mutex_lock` and it uses 0 % CPU. What is this, and how do you confirm it?",
      choices: [
        "A livelock; check CPU usage",
        "A deadlock; take all thread backtraces and the mutex owners (glibc's `__data.__owner`) to find the cycle of holders and waiters",
        "Starvation; raise priorities",
        "A memory leak",
      ],
      answerIndex: 1,
      explanation: "Blocked threads with no CPU usage point to deadlock. A livelock burns CPU while making no progress.",
    },
    {
      question: "On a 32-bit MCU, a 64-bit microsecond timestamp combines a 32-bit hardware counter with an overflow count updated by an ISR. Timestamps occasionally jump by about 71.6 minutes. What is the fix?",
      choices: [
        "Make the variables volatile",
        "Read the overflow count, then the counter, then the overflow count again, and retry if it changed (or read inside a critical section that also checks the pending-overflow flag)",
        "Increase the timer clock",
        "Use a float timestamp",
      ],
      answerIndex: 1,
      explanation: "2³² µs ≈ 71.6 minutes: a torn read across a counter wrap. `volatile` doesn't make two separate reads atomic.",
    },
    {
      question: "You add a `usleep(100)` where you suspect a race window is, and the failure rate does not change. What have you learned?",
      choices: [
        "Nothing: delays never affect races",
        "Your hypothesis about where the window is is probably wrong, so move the delay or reconsider the interleaving",
        "The bug is fixed",
        "The race is in the kernel, not in your code",
      ],
      answerIndex: 1,
      explanation: "A delay inside the real window raises the failure rate dramatically (from a few per 10,000 to almost every trial in the lesson's measurement). No change means the window is elsewhere.",
    },
  ],

  "performance-profiling": [
    {
      question: "What is the difference between `perf stat` and `perf record`?",
      choices: [
        "They are the same",
        "`perf stat` counts events over the whole run (totals, IPC); `perf record` samples the PC and call stack periodically to show where time goes",
        "`perf record` only works on kernels",
        "`perf stat` needs debug symbols",
      ],
      answerIndex: 1,
      explanation: "Counting is cheap and precise but has no location. Sampling gives a statistical location profile, with overhead set by the sampling rate.",
    },
    {
      question: "A loop calls `strlen(s)` in its condition and writes to `s` in the body. Why does it dominate the profile?",
      choices: [
        "strlen is a system call",
        "The compiler can't hoist strlen because the body modifies the string, so every iteration rescans it, making the loop O(n²)",
        "strlen disables the cache",
        "The loop is vectorised incorrectly",
      ],
      answerIndex: 1,
      explanation: "In the lesson, hoisting it cut runtime from about 113–121 ms to 57–59 ms, with identical output.",
    },
    {
      question: "A profile with frame-pointer unwinding shows `main → strlen`, but you know `strlen` is called from `sanitize`. Why, and how do you fix the call graph?",
      choices: [
        "perf has a bug",
        "glibc's hand-written strlen doesn't set up a frame pointer, so the unwinder skips its caller; record with `--call-graph dwarf` (or LBR) instead",
        "sanitize was never called",
        "The sampling frequency was too low",
      ],
      answerIndex: 1,
      explanation: "Frame-pointer unwinding needs every frame to keep a frame pointer. DWARF unwinding uses debug information and recovered `sanitize` in the lesson's real profile.",
    },
    {
      question: "After two optimisations, no function exceeds about 30 % of the profile. What does this suggest?",
      choices: [
        "Keep micro-optimising the top function",
        "The profile is flat; further large gains need an algorithmic or design change rather than local tuning",
        "The profiler is broken",
        "The program is I/O-bound",
      ],
      answerIndex: 1,
      explanation: "Amdahl's law: a function at 30 % can save at most 30 %. Hotspot tuning has diminishing returns once nothing dominates.",
    },
    {
      question: "Top-down analysis shows a kernel is about 60 % Backend Bound, mostly Memory Bound. Which change is most likely to help?",
      choices: [
        "Reducing branch mispredictions",
        "Improving data locality: smaller or struct-of-arrays layouts, blocking for cache, prefetching, or huge pages if dTLB misses are high",
        "Unrolling loops to reduce instruction count",
        "Increasing the instruction cache size",
      ],
      answerIndex: 1,
      explanation: "Top-down directs effort to the largest category. Memory-bound slots are fixed by reducing or hiding memory traffic, not by frontend or branch work.",
    },
    {
      question: "How do you measure the execution time of a function precisely on a Cortex-M4 with no OS profiler?",
      choices: [
        "Count instructions in the disassembly",
        "Enable the DWT cycle counter (TRCENA in DEMCR, then CYCCNTENA) and read CYCCNT before and after; unsigned subtraction handles one wrap",
        "Use printf timestamps",
        "It cannot be measured without an oscilloscope",
      ],
      answerIndex: 1,
      explanation: "CYCCNT counts core cycles. Cortex-M0/M0+ lack it, so use a timer there. GPIO toggles on a logic analyser show jitter across many runs.",
    },
  ],
};
