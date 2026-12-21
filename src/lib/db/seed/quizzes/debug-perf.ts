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
  "hw-sw-co-debugging": [
    {
      question: "An I²C sensor NACKs only when a nearby motor starts. Which instrument should you reach for first, and why?",
      choices: [
        "A logic analyser, because it decodes I²C",
        "An oscilloscope on the supply and the bus lines, because the symptom points to an electrical cause such as droop or noise",
        "ETM trace, to see the instruction flow",
        "ITM over SWO, to print the NACKs",
      ],
      answerIndex: 1,
      explanation:
        "A failure that follows an electrical event needs the analog view: supply dips, ground bounce and slow or noisy edges. A logic analyser reduces each signal to 0 and 1 at its own threshold and can hide exactly that.",
    },
    {
      question: "You want to measure interrupt latency from a timer event to the first line of the ISR on target, across thousands of occurrences. What is the cheapest accurate method?",
      choices: [
        "printf the DWT cycle count from the ISR over a UART",
        "Raise a spare GPIO with one BSRR store at ISR entry and capture it, together with the timer's output signal, on a logic analyser",
        "Single-step the ISR in the debugger",
        "Enable ETM and count instructions",
      ],
      answerIndex: 1,
      explanation:
        "A single atomic store costs a few cycles and puts the software event on the same time axis as the hardware event. The analyser's pulse statistics give minimum, maximum and jitter over many samples. printf and single-stepping change the timing they measure.",
    },
    {
      question: "A logic analyser sampling at 200 MS/s decodes perfect SPI data at 40 MHz, but the MCU's checksum fails. What is the most likely explanation?",
      choices: [
        "The analyser is too fast to see errors",
        "The MCU samples MISO at its own edge and threshold. Timing at the MCU's pin is marginal even though the analyser, probing elsewhere with its own threshold, sees valid bits",
        "SPI cannot run at 40 MHz",
        "The checksum algorithm is wrong only at high speed",
      ],
      answerIndex: 1,
      explanation:
        "The analyser decides bits with its own threshold and sampling instant, possibly at a different point on the trace. Measure with a scope at the receiving pin: clock-to-output delay plus trace delay plus setup time may no longer fit in half a clock period.",
    },
    {
      question: "What does ITM over SWO give you that a UART printf does not?",
      choices: [
        "Unlimited bandwidth",
        "Writes of a few cycles to stimulus ports with formatting done on the host, plus hardware packets such as exception trace and PC samples from the DWT",
        "Full instruction trace of every branch",
        "Debugging without any debug probe",
      ],
      answerIndex: 1,
      explanation:
        "A stimulus-port write is a single store into a FIFO, and the TPIU sends it over one pin. The DWT adds exception and PC-sampling packets. Bandwidth is limited (typically a few Mbit/s), and an overflow packet tells you when data was lost.",
    },
    {
      question: "A Cortex-M7 HardFaults with a corrupted stack, so the debugger's backtrace is useless. Which tool shows how the code got there?",
      choices: [
        "A logic analyser on the SWD pins",
        "ETM instruction trace captured into the on-chip trace buffer or a trace probe, stopped on fault entry",
        "ITM_SendChar() from the fault handler",
        "An oscilloscope on the reset line",
      ],
      answerIndex: 1,
      explanation:
        "ETM records the branch history independently of the stack, so the decoder can rebuild the last instructions executed before the fault. On Cortex-M0+ the MTB plays the same role with a small ring in SRAM.",
    },
    {
      question: "A 3.3 V signal with 1 ns edges shows heavy ringing on the scope. The probe uses its 15 cm ground clip. What should you do before blaming the board?",
      choices: [
        "Increase the scope's sample rate",
        "Re-measure with the short ground spring at the probe tip, because a long ground lead adds inductive ringing of its own",
        "Switch to a ×1 probe",
        "Enable the scope's 20 MHz bandwidth limit and conclude the signal is clean",
      ],
      answerIndex: 1,
      explanation:
        "The ground clip forms a loop whose inductance, together with the probe's capacitance, rings at fast edges. A short ground connection removes that artefact. A bandwidth limit hides real problems as well as fake ones.",
    },
  ],
  "boot-failure-debugging": [
    {
      question: "A Linux SoC board prints the U-Boot SPL banner and then nothing more, on every power-up. Where should you look first?",
      choices: [
        "The kernel's device tree",
        "DRAM initialisation and the load of the next stage: DRAM parameters, training log, the DRAM supply",
        "The root filesystem",
        "The init system",
      ],
      answerIndex: 1,
      explanation:
        "The first stage runs from on-chip SRAM to bring up DRAM and load the next stage into it. Silence right after its banner almost always means DRAM configuration, training or power. The kernel and device tree come much later.",
    },
    {
      question: "U-Boot prints `Starting kernel ...` and the console goes silent. Which change gives you more information fastest?",
      choices: [
        "Rebuild U-Boot with more debug output",
        "Add `earlycon` to the kernel command line (with stdout-path in the device tree), so the kernel prints before its real console driver is up",
        "Increase the watchdog timeout",
        "Reflash the root filesystem",
      ],
      answerIndex: 1,
      explanation:
        "The kernel may well be running but unable to print until its console driver probes. earlycon gives output from the first C code. That shows a wrong device tree, load address or console setting, or a crash in early init.",
    },
    {
      question: "Breadcrumbs in a .noinit section show garbage after power-on, but survive watchdog resets. Why must the boot code treat a power-on or brown-out reset as a cold start?",
      choices: [
        "Because the reset flags cannot be read after power-on",
        "Because SRAM loses its contents without power, so after power-on the record is random data, which the magic number and checksum must reject",
        "Because .noinit is in flash",
        "Because the watchdog is disabled after power-on",
      ],
      answerIndex: 1,
      explanation:
        "A warm reset keeps SRAM contents, which is what makes breadcrumbs work. A power cycle does not. Validate the record with a magic number and a checksum, and reinitialise it on power-on and brown-out flags.",
    },
    {
      question: "A device resets every 9 s in the field, reset cause independent watchdog, but boots fine on the bench with a debugger attached. What is a likely explanation for the difference?",
      choices: [
        "The debugger supplies more current",
        "The debug tools set the freeze bit that stops the watchdog while the core is halted, so a slow boot step only completes on the bench",
        "SWD disables the reset pin",
        "The watchdog only works at low temperature",
      ],
      answerIndex: 1,
      explanation:
        "MCUs can freeze their watchdogs while the core is halted in debug, and OpenOCD's STM32 configurations set that bit. A long first-boot step, such as a filesystem check, can then pass on the bench and be cut off in the field. Feed the watchdog by progress, and test without the debugger.",
    },
    {
      question: "A new image is flashed to a Cortex-M at 0x08000000. The debugger can only connect under reset, and the core faults immediately when released. Reading flash at 0x08000000 shows 0x08001234 and 0x20000101 in the first two words. What is wrong?",
      choices: [
        "Nothing: these are valid values",
        "The image is linked or placed wrongly: the first word must be the initial stack pointer (an address in RAM) and the second the reset handler address (in flash, odd for Thumb)",
        "The watchdog is enabled",
        "The flash is read-protected",
      ],
      answerIndex: 1,
      explanation:
        "On reset the core loads SP from word 0 and PC from word 1 of the vector table. Here they are swapped or shifted: SP points into flash and the reset vector into RAM, so the first instruction fetch faults. Check the linker script, the image offset and the vector table placement.",
    },
    {
      question: "How does U-Boot's boot-count limit stop a bad update from causing an endless reboot loop?",
      choices: [
        "It disables the watchdog after three boots",
        "It increments a counter that survives resets on every boot; above `bootlimit` it runs `altbootcmd` (e.g. the previous slot), and user space clears the counter once the system is healthy",
        "It reflashes the device from the network",
        "It halts the CPU until a technician arrives",
      ],
      answerIndex: 1,
      explanation:
        "The counter only resets when the new image proves itself healthy. A crash, hang or watchdog reset before that point raises it, and after the limit U-Boot boots the fallback. It is the same idea as counting watchdog resets in a row on an MCU.",
    },
  ],
};
