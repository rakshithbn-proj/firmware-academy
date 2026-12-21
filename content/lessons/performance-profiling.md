## The idea

Performance work has one rule: **measure, then change one thing, then measure again**. Intuition about
where time goes is wrong often enough that skipping the measurement wastes days. There are two
kinds of measurement:

- **Counting:** how many cycles, instructions, cache misses or page faults occurred in total
  (`perf stat`, a cycle counter around a function). Cheap and precise, but it doesn't say *where*.
- **Sampling:** interrupt the program periodically (on a timer or every N events) and record the
  program counter and call stack (`perf record`). That gives a statistical picture of where time goes,
  with overhead you choose through the sampling rate.

Then **Amdahl's law** decides what is worth optimising: making a function that takes 10 % of the time
infinitely fast saves at most 10 %.

## Why it matters

"How would you find out why this is slow?" comes up for every performance-sensitive role: GPU
drivers, Linux platform work, DSP firmware and robotics. Interviewers look for a measurement-first
method, a working knowledge of `perf` and hardware counters, and awareness of profiling mistakes. On
microcontrollers there is no `perf`, so you also need the embedded equivalents.

## A worked example, measured

A telemetry stage sanitises 2,000 messages of 2 KB, computes a CRC-32 over each, and sorts the results.
Version 0 contains a classic bug:

```c
// Replace non-printable bytes. Bug: strlen() in the loop condition rescans the string on
// every iteration, and because the body writes to s the compiler cannot hoist it: O(n^2).
void sanitize(char *s) {
    for (size_t i = 0; i < strlen(s); i++)
        if (!isprint((unsigned char)s[i])) s[i] = '?';
}
```

`perf stat` (counting) on the build VM:

```text
 Performance counter stats for './telem':

            112.64 msec task-clock                       #    0.992 CPUs utilized
   <not supported>      cycles
   <not supported>      instructions
```

The build VM (a Firecracker micro-VM) exposes no hardware PMU to guests, so only software events
like `task-clock`, `page-faults` and `context-switches` work. On bare metal or a PMU-enabled VM, the
same command also prints cycles, instructions and **IPC**. Know how to tell a missing counter apart from
a zero.

`perf record -e cpu-clock -F 4999 -g` (sampling), then `perf report --no-children`:

| Version | Time (2 runs) | Top of the profile |
|---|---|---|
| 0: original | 112.6 / 121.3 ms | `__strlen_evex` 44.2 %, `crc32_bitwise` 37.3 %, `sanitize` 8.2 % |
| 1: `strlen` hoisted out of the loop | 57.3 / 59.3 ms | `crc32_bitwise` 67.4 %, `main` 15.0 %, `sanitize_fixed` 12.4 % |
| 2: + table-driven CRC | 27.3 / 27.8 ms | `sanitize_fixed` 30.5 %, `crc32_table` 29.9 %, `main` 28.1 % |

Each step fixed the top item, re-profiled, and checked that the output (the minimum CRC) was unchanged.
The second fix replaced eight shift-and-XOR steps per byte with one table lookup:

```c
__attribute__((noinline)) uint32_t crc32_table(const char *p, size_t n) {
    uint32_t c = 0xFFFFFFFFu;
    for (size_t i = 0; i < n; i++) c = (c >> 8) ^ crc_table[(c ^ (uint8_t)p[i]) & 0xFF];
    return ~c;
}
```

After two steps the profile is flat, with no single item above a third. Further gains need a different
algorithm (slice-by-8 or a hardware CRC instruction such as `crc32` on Armv8 or SSE4.2's
`crc32`, though that one computes the CRC-32C polynomial) or a different design, such as skipping
sanitisation for trusted sources. A flat profile is the signal to stop micro-optimising.

## Call stacks: a real pitfall

Who calls `strlen`? With frame-pointer unwinding (`-g`), perf reported:

```text
    44.17%
            ---__libc_start_main@@GLIBC_2.34
               __libc_start_call_main
               main
               __strlen_evex
```

`sanitize` is missing. glibc's hand-written `strlen` doesn't set up a frame pointer, so the unwinder
skips its caller. That attributes the cost to the wrong function. With `--call-graph dwarf`, perf copies
a slice of stack with each sample and unwinds using debug information:

```text
    41.95%
            ---__libc_start_main_impl (inlined)
               __libc_start_call_main
               main
               sanitize
               __strlen_evex
```

Use frame pointers (`-fno-omit-frame-pointer`) in your own code, and DWARF or LBR unwinding (Intel)
when you need to see through libraries. Many distributions now build everything with frame pointers for
exactly this reason.

## Flame graphs

A flame graph turns thousands of stacks into one picture: each box is a function, its width is the
fraction of samples containing it, and children sit on top of their callers. `perf report -g folded`
produces the input format directly, one line per unique stack with its sample count:

```text
146 _start;__libc_start_main_impl (inlined);__libc_start_call_main;main;sanitize;__strlen_evex
134 _start;__libc_start_main_impl (inlined);__libc_start_call_main;main;crc32_bitwise
21 _start;__libc_start_main_impl (inlined);__libc_start_call_main;main;sanitize
```

Brendan Gregg's FlameGraph scripts, or tools such as speedscope and Firefox Profiler, render it. Read
a flame graph from wide to narrow: wide plateaus at the top are hot functions; a wide tower means one
call path dominates. Colours carry no meaning unless the tool says so.

## Hardware counters

When the PMU is available, the counters that answer most questions:

| Metric | What it suggests |
|---|---|
| **IPC** (instructions ÷ cycles) | modern cores retire up to 4–8 instructions per cycle; well below 1 usually means stalls (memory, branch mispredicts) |
| **Cache misses per 1,000 instructions** (MPKI), L1D, LLC | memory-bound behaviour; compare with the data structure size (see [Cache-Aware Programming and False Sharing](/lessons/cache-aware-programming)) |
| **Branch mispredicts per 1,000 instructions** | data-dependent branches; each costs about 15 cycles on big cores (see [Pipelines, Branch Prediction and Out-of-Order Execution](/lessons/cpu-microarchitecture)) |
| **dTLB misses** | large, scattered working sets; consider huge pages |
| `page-faults`, `context-switches`, `cpu-migrations` | OS effects: first-touch faults, blocking, scheduler interference |

The **top-down method** (Yasin, 2014) classifies every pipeline slot into four groups: *Retiring*
(useful work), *Bad Speculation*, *Frontend Bound* (instruction supply) and *Backend Bound*, which splits
into *Memory* and *Core*. Then you drill into the largest group. Intel exposes it through
`perf stat --topdown` and VTune. Arm publishes equivalent methodologies and tooling for Neoverse
cores. It stops you optimising branch prediction when the real problem is DRAM latency.

## Embedded: no perf, still measurable

On a Cortex-M, the DWT cycle counter gives exact cycle counts:

```c
#define DEMCR       (*(volatile uint32_t *)0xE000EDFCu)   /* Debug Exception and Monitor Control */
#define DEMCR_TRCENA (1u << 24)                            /* enable DWT and ITM */
#define DWT_CTRL    (*(volatile uint32_t *)0xE0001000u)
#define DWT_CYCCNT  (*(volatile uint32_t *)0xE0001004u)
#define DWT_LAR     (*(volatile uint32_t *)0xE0001FB0u)   /* lock access, needed on some M7 parts */

void cycle_counter_init(void) {
    DEMCR |= DEMCR_TRCENA;
    DWT_LAR = 0xC5ACCE55u;                                 /* unlock (ignored where not implemented) */
    DWT_CYCCNT = 0;
    DWT_CTRL |= 1u;                                        /* CYCCNTENA */
}

// Measure a function in cycles. Unsigned subtraction handles one wrap of the 32-bit counter.
uint32_t cycles_of(void (*fn)(void)) {
    uint32_t start = DWT_CYCCNT;
    fn();
    return DWT_CYCCNT - start;
}
```

Compiled for Cortex-M4 with clang (`--target=thumbv7em-none-eabi`), `cycles_of` is two loads of
`0xE0001004` around the call and one subtraction. Cortex-M0/M0+ have no cycle counter, so use a
SysTick or timer peripheral instead. Other embedded techniques:

- **Statistical PC sampling:** a periodic timer interrupt records the stacked PC into a histogram, a
  poor man's `perf record`. The DWT can also emit periodic PC samples over SWO, which tools decode
  into a profile with no code changes.
- **GPIO toggles** at function entry and exit on a logic analyser: true timing, including jitter
  across thousands of iterations.
- **ETM instruction trace** (with a trace probe) gives complete execution history and exact
  coverage, at the cost of hardware.
- Measure **worst case**, not just average: run with caches cold and interrupts at their maximum
  rate. Real-time budgets are about the tail (see [Deterministic Scheduling and WCET](/lessons/deterministic-scheduling-wcet)).

## Common mistakes

- Profiling a debug (`-O0`) build, or a build different from the one you ship.
- Optimising the test harness: in an earlier draft of this example, generating the test data with
  `rand()` took 30 % of the profile.
- Being misled by inlining: inlined functions vanish into their caller (`main` above). Use
  `perf annotate`, or mark functions `noinline` while investigating.
- Too few samples to be meaningful, or a single run. Report a spread (the table above shows two runs).
- Ignoring frequency scaling, thermal throttling and other load. Pin the CPU frequency and core for
  benchmarks.
- Measuring averages when the requirement is a deadline.

## Debug this

*Scenario: a Linux sensor-fusion process takes 30 % CPU on an Arm SoC. `perf top` shows 25 % in
`memcpy`, and the team proposes writing a faster NEON memcpy.*

Method: don't optimise `memcpy`; find out why it's called so much. Run `perf record --call-graph dwarf`
and look at callers. The profile shows `memcpy` under a message-queue `publish()` that copies each
4 MB point cloud to every one of three subscribers, 30 times a second: 360 MB/s of copying. The fix is
architectural: shared buffers with reference counting, or zero-copy (dma-buf, or a shared-memory
transport). That removes the copies instead of speeding them up. Then confirm with `perf stat` that the
CPU share dropped, and check that the cache-miss rate fell along with it.

## Interview answer

> **"This service is slow. How do you find out why?"**
> "I start by making it measurable: a reproducible workload and a metric, like latency at a percentile
> or throughput. Then `perf stat` to see the big picture: CPU-bound or waiting, IPC, cache and branch
> misses, page faults and context switches. If it's CPU-bound, `perf record` with call graphs, using
> DWARF unwinding if libraries lack frame pointers, and a flame graph to find the dominant paths. I fix
> the top item, re-measure and check the output is unchanged, and stop when the profile is flat or I hit
> the target. If IPC is low, top-down analysis tells me whether it's memory, frontend or speculation
> before I change code. On a microcontroller I'd use the DWT cycle counter, PC sampling over SWO and
> GPIO timing on a logic analyser instead."

## References

- `perf` documentation: `perf-stat(1)`, `perf-record(1)`, `perf-report(1)`; perf wiki tutorial
  (perf.wiki.kernel.org).
- B. Gregg, *Systems Performance: Enterprise and the Cloud*, 2nd ed., Addison-Wesley, 2020; FlameGraph
  repository (github.com/brendangregg/FlameGraph).
- A. Yasin, "A Top-Down Method for Performance Analysis and Counters Architecture", *IEEE ISPASS*,
  2014.
- Intel, *Intel 64 and IA-32 Architectures Optimization Reference Manual* (top-down analysis).
- Arm, *Armv7-M Architecture Reference Manual* (DDI 0403): DWT, CYCCNT, PC sampling.
- G. M. Amdahl, "Validity of the single processor approach to achieving large scale computing
  capabilities", *AFIPS Conference Proceedings*, 1967.
