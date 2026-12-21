## The idea

Schedulability analysis (see [Schedulability Analysis: RMS, Response-Time Analysis and EDF](/lessons/rt-schedulability-analysis)) assumes
you know each task's **worst-case execution time** (WCET) and that the scheduler behaves exactly as
modelled. This lesson covers both halves of that assumption:

1. **Deterministic scheduling:** the *cyclic executive*, a schedule computed offline and replayed
   forever. It is still the backbone of much flight-critical software, because its timing is known by
   construction.
2. **WCET:** where the *C* numbers come from, why measuring "the slowest run we saw" isn't a bound, and
   how static analysis produces one.
3. **Multicore interference:** why a task's WCET on one core depends on what the other cores do, and what
   certification guidance (CAST-32A, AMC 20-193, AC 20-193) expects you to do about it.

## Why it matters

Aerospace and automotive interviewers probe this directly: "How did you establish WCET?", "What changes
on a multicore processor?", "Why would anyone still use a cyclic executive?" Answering well separates
engineers who have produced timing evidence for a certification authority from those who have only used
an RTOS. On GPU and SoC teams the same reasoning appears as tail latency, shared-cache contention and
memory-bandwidth regulation.

## The cyclic executive

All tasks are periodic. The **major frame** (hyperperiod) is the least common multiple of the periods.
It is divided into equal **minor frames** of length *f*, and a static table lists which jobs run in each
minor frame. A timer interrupt starts each frame; the executive runs that frame's jobs to completion, in
order, and checks for overrun. Nothing is decided at run time.

Choosing *f* (Baker and Shaw, 1989):

```c
// Minor-frame size f must (Baker & Shaw 1989; Liu, Real-Time Systems, 2000):
//   1. be at least every task's WCET, so no job needs splitting;
//   2. divide the major frame (hyperperiod) evenly;
//   3. satisfy 2f - gcd(f, T_i) <= D_i, so a full frame always fits between release and deadline.
int frame_ok(const struct task *t, int n, long f, long major) {
    if (major % f) return 0;
    for (int i = 0; i < n; i++)
        if (t[i].C > f || 2 * f - gcd(f, t[i].T) > t[i].D) return 0;
    return 1;
}
```

**Worked example**, in ms (*C*, *T* = *D*): A = (1, 10), B = (2, 20), C = (3, 40), D = (5, 40). The major
frame is 40. Of the divisors of 40 that are at least 5 (the largest *C*), the program found:

| *f* | Valid? | Why |
|---|---|---|
| 5 | yes | |
| 8 | no | for A: 2·8 − gcd(8, 10) = 14 > 10 |
| 10 | **yes** (chosen: largest valid, fewest frame switches) | |
| 20, 40 | no | for A: 2·20 − 10 = 30 > 10 |

Placing each job in the least-loaded frame within its window gave this table:

```text
frame 0 (0-10 ms): load 3: A B
frame 1 (10-20 ms): load 4: A C
frame 2 (20-30 ms): load 3: A B
frame 3 (30-40 ms): load 6: A D
```

The run-time part is trivial, and that is the point:

```c
// The table produced offline (major frame 40 ms, minor frame 10 ms). Nothing is decided at run time.
static const job_fn frame_jobs[4][3] = {
    { task_a, task_b, 0 },
    { task_a, task_c, 0 },
    { task_a, task_b, 0 },
    { task_a, task_d, 0 },
};

void cyclic_executive(void) {
    for (int frame = 0;; frame = (frame + 1) % 4) {
        wait_for_frame_tick();
        for (int j = 0; j < 3 && frame_jobs[frame][j]; j++)
            frame_jobs[frame][j]();
        if (frame_elapsed_us() > 10000)              /* frame overrun: a design error, not a hiccup */
            frame_overrun(frame);
    }
}
```

**Strengths:** fully deterministic; no pre-emption, so no shared-data races between tasks and no
blocking analysis; jitter is known; easy to verify and certify; a natural fit for ARINC 653 partition
windows. **Weaknesses:** brittle, since a new task or a changed period means rebuilding the table;
aperiodic events have to be polled; long jobs must be split manually ("frame slicing"); non-harmonic
periods create huge major frames. Many systems combine the two approaches: a time-partitioned outer
schedule (ARINC 653 major frame), with fixed-priority scheduling inside each partition.

## WCET: why measurement isn't enough

Execution time varies with input data (paths), cache and pipeline state, interrupts, and other cores.
The same routine on the build VM, a lookup-heavy loop over a 512 KB table, 200 runs each:

| Condition | min | mean | max |
|---|---|---|---|
| alone, warm cache | 21.2–21.6 µs | 25.3–27.8 µs | 144–249 µs |
| alone, cold cache (64 MB evicted first) | 91–96 µs | 118–135 µs | 246–413 µs |

Three lessons. First, cache state alone changes the time by **more than 4×**. A test that always runs warm
underestimates badly. Second, the maximum is unstable between two identical experiments (144 vs 249 µs
warm): the tail comes from interrupts, the hypervisor and other events. Third, a measured maximum is
only the worst case *of what you tested*. That is why measurement-based WCET adds an engineering margin
(commonly 20–50 %, justified per project) and pushes for worst-case conditions: cold caches, the longest
paths (structural coverage helps here), maximum interrupt load, and the worst inputs.

**Static WCET analysis** computes a safe upper bound without running the code. It analyses the binary:

1. Reconstruct the control-flow graph from the machine code.
2. Determine **loop bounds** and infeasible paths, automatically or from annotations.
3. Model the processor microarchitecturally: abstract interpretation classifies each memory access as
   *always hit*, *always miss*, *persistent*, or *unclassified* in the cache; it also models the pipeline.
4. Find the longest path, typically with integer linear programming (implicit path enumeration).

Tools: AbsInt aiT (static, used in DO-178C programmes), OTAWA (open source, academic), and Rapita
RapiTime (hybrid: on-target measurement of basic blocks combined with structural analysis). Static
analysis needs a **predictable** processor model. Simple in-order cores with scratchpads or lockable
caches are analysable; out-of-order cores with complex speculation and undocumented shared resources
give bounds that are either very pessimistic or unobtainable. That is why safety-critical designs prefer
simpler cores, or lock caches and disable features.

Design for analysability: bounded loops (often a coding-standard rule), no recursion, no dynamic
allocation, limited function pointers, interrupts bounded in rate, and data placed in tightly coupled
memory (TCM) for predictable access time.

## Multicore interference

On a multicore processor, tasks on different cores share the L2/L3 cache, the interconnect, the memory
controller and DRAM banks, and I/O. A task's WCET measured alone is no longer valid when other cores
run. The same routine with three "stressor" threads streaming through 64 MB on the other cores:

| Condition | min | mean |
|---|---|---|
| cold cache, alone | 91–96 µs | 118–135 µs |
| cold cache, 3 stressor cores | 130–134 µs | 208–223 µs |
| warm cache, 3 stressor cores | 21.3–21.4 µs | 25.5–26.9 µs |

The cold-cache case got **about 1.7× slower** on average because its misses now compete for the shared
memory system. The warm case was unaffected, because its 512 KB fits in the core's private L2 and never
touches shared resources. Interference hits whatever goes through shared resources. Real avionics
processors can show far worse slowdowns, and the worst case depends on the precise hardware.

Certification guidance, **CAST-32A** (FAA position paper, 2016), now superseded by **AMC 20-193**
(EASA, 2022) and **AC 20-193** (FAA, 2024), asks the applicant to:

- identify every **interference channel** (shared caches, interconnect, memory, I/O, and also shared
  power and clock management);
- show the software's timing and resource use stay within budget in the presence of interference,
  through mitigation, measurement with worst-case "enemy" loads, or both;
- control configuration settings that affect interference, and plan for robust partitioning and
  error handling.

**Mitigations:**

| Technique | What it does |
|---|---|
| Cache partitioning (page colouring, way locking, Arm MPAM cache-portion partitioning) | stops other cores evicting your lines |
| Memory-bandwidth regulation (MemGuard-style budgets, Arm MPAM bandwidth controls) | caps each core's DRAM traffic per period |
| Time partitioning across cores | only one critical task touches shared resources at a time |
| Disabling cores or features | the simplest certifiable answer, often chosen in practice |
| Measurement under stressors | evidence that the bound holds with worst-case neighbours |

## Debug this

*Scenario: a flight-control partition passed timing tests with 30 % margin on a quad-core processor,
with only one core enabled. After the maintenance-logging function was moved to a second core, the
control partition occasionally overruns its window by a few percent, but only while a large log upload
is in progress.*

Diagnosis: a textbook interference channel. The logging core's bulk memory traffic, and possibly its DMA
to the network interface, competes for the shared L2 and the DRAM controller. The control code's cache
misses now take longer. The original WCET evidence covered one active core, so it no longer applies.
Steps: characterise the slowdown with a stressor that reproduces the upload's memory pattern; identify
the channel (shared cache or DRAM bandwidth) by partitioning one at a time; mitigate, for example with
cache partitioning for the control partition plus a bandwidth budget on the logging core, or by
scheduling uploads outside control windows; then redo the timing evidence with worst-case enemies on
every other core, as AMC 20-193 expects.

## Interview answer

> **"How did you establish WCET for your software, and what changes on multicore?"** *(Model answer: describe your own programme's evidence in this shape.)*
> "For our DAL A software we combined measurement and analysis. We measured on target under worst-case
> conditions: caches flushed, maximum interrupt load, inputs chosen from structural coverage to drive the
> longest paths. We used a hybrid timing tool to attribute time to basic blocks, then added a justified
> margin. Where the processor was analysable we cross-checked with static analysis. Code rules made that
> possible: bounded loops, no recursion, no dynamic allocation. On multicore, the WCET measured alone is
> invalid because of shared caches, interconnect and memory. Following AMC 20-193, we identified the
> interference channels, partitioned the cache, regulated memory bandwidth on non-critical cores, and
> repeated the timing measurements with stressor applications on every other core to show the budgets
> still held."

## References

- T. P. Baker and A. Shaw, "The Cyclic Executive Model and Ada", *Real-Time Systems* 1(1), 1989.
- J. W. S. Liu, *Real-Time Systems*, Prentice Hall, 2000 (cyclic scheduling, frame-size constraints).
- R. Wilhelm et al., "The Worst-Case Execution-Time Problem: Overview of Methods and Survey of Tools",
  *ACM Transactions on Embedded Computing Systems* 7(3), 2008.
- FAA, *CAST-32A: Multi-core Processors*, Certification Authorities Software Team position paper, 2016.
- EASA, *AMC 20-193: Use of Multi-Core Processors*, 2022; FAA, *AC 20-193: Use of Multi-Core
  Processors*, 2024.
- H. Yun et al., "MemGuard: Memory Bandwidth Reservation System for Efficient Performance Isolation in
  Multi-core Platforms", *IEEE RTAS*, 2013.
- Arm, *Memory System Resource Partitioning and Monitoring (MPAM)* architecture specification.
- RTCA DO-178C, *Software Considerations in Airborne Systems and Equipment Certification*, 2011
  (timing analysis within verification).
