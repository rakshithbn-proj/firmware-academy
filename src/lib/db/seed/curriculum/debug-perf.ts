import type { SeedTrack } from "./types";

export const debugPerf: SeedTrack = {
  slug: "debug-perf",
  title: "Debugging and Performance Engineering",
  description:
    "Systematic root-cause analysis, memory and concurrency failures, hardware/software co-debugging, profiling and performance counters, taught through realistic scenarios.",
  icon: "bug",
  modules: [
    {
      slug: "debug-method",
      title: "Debugging Method",
      summary: "How experienced engineers find the cause of failures they have never seen before.",
      lessons: [
        {
          slug: "debugging-methodology",
          title: "Root-Cause Debugging: A Method for Unfamiliar Failures",
          summary: "Hypothesis-driven debugging, bisection, instrumentation without disturbing timing, and writing up the root cause.",
          objectives: [
            "Run a hypothesis-driven debugging loop and keep an evidence log",
            "Reduce a failure with bisection (code, configuration, hardware, time)",
            "Instrument timing-sensitive code without hiding the bug",
            "Write a root-cause analysis that separates trigger, defect and escape",
          ],
          estMinutes: 24,
        },
        {
          slug: "hw-sw-co-debugging",
          title: "Hardware/Software Co-Debugging: Scopes, Logic Analysers and Trace",
          summary: "Using oscilloscopes, logic analysers, GPIO markers and ETM/ITM trace to see what software and hardware actually did.",
          objectives: [
            "Choose between a scope, a logic analyser and on-chip trace for a symptom",
            "Use GPIO markers to measure software timing on a logic analyser",
            "Capture and decode ITM/SWO and ETM trace",
            "Prove whether a fault is in hardware or software",
          ],
          estMinutes: 22,
        },
        {
          slug: "boot-failure-debugging",
          title: "Debugging Boot Failures and Watchdog Resets",
          summary: "From no output at all to a reset loop: a staged approach to early boot and watchdog failures.",
          objectives: [
            "Locate a boot failure by stage using reset-cause registers, debug UART and JTAG",
            "Debug watchdog resets with breadcrumb logs in no-init RAM",
            "Diagnose DRAM, clock and power-sequencing failures in early boot",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "failure-classes",
      title: "Failure Classes",
      summary: "The bugs that survive testing: memory corruption, races, deadlocks and timing failures.",
      lessons: [
        {
          slug: "memory-corruption-debugging",
          title: "Debugging Memory Corruption",
          summary: "Stack overflows, heap corruption, use-after-free and wild writes: catching them with watchpoints, guards and sanitizers.",
          objectives: [
            "Recognise the signatures of stack overflow, heap corruption and use-after-free",
            "Use hardware watchpoints to catch a wild write in the act",
            "Add stack canaries, MPU guard regions and heap integrity checks",
            "Use ASan and Valgrind on host builds of firmware logic",
          ],
          estMinutes: 24,
        },
        {
          slug: "concurrency-bug-debugging",
          title: "Debugging Races, Deadlocks and Intermittent Failures",
          summary: "Reproducing and proving concurrency bugs with stress, ThreadSanitizer, lockdep and timing perturbation.",
          objectives: [
            "Turn a one-in-a-week failure into a reproducible test",
            "Use ThreadSanitizer and lockdep to find races and lock-order inversions",
            "Diagnose a deadlock and a livelock from thread states",
            "Fix races with the smallest correct change and prove the fix",
          ],
          estMinutes: 24,
        },
      ],
    },
    {
      slug: "performance-engineering",
      title: "Performance Engineering",
      summary: "Measuring before optimising: profilers, hardware counters, latency and throughput.",
      lessons: [
        {
          slug: "performance-profiling",
          title: "Profiling and Hardware Performance Counters",
          summary: "perf, PMU events, sampling vs counting, flame graphs and top-down analysis.",
          objectives: [
            "Use perf stat and perf record to find where time goes",
            "Interpret IPC, cache-miss and branch-miss counters",
            "Read a flame graph and avoid common profiling mistakes",
            "Apply top-down analysis to classify a bottleneck",
          ],
          estMinutes: 24,
        },
      ],
    },
  ],
};
