## Proving deadlines, not hoping

A flight control law that runs late is as wrong as one that computes the wrong answer. Certification
needs evidence that every task meets its deadline in the worst case, under any combination of inputs and
timing, not just in the test runs that happened to be observed. That evidence rests on two things: a
**scheduling approach** whose behaviour can be analysed, and a bound on each task's **worst-case execution
time (WCET)**. If either is weak, the schedulability argument fails.

## Cyclic executives

The oldest and still very common approach in avionics is the **cyclic executive**: a fixed, precomputed
timetable. Time is divided into **minor frames** started by a periodic timer, and a sequence of minor
frames forms a **major frame** that repeats forever. Each minor frame runs a fixed list of functions to
completion.

Typical choices: the major frame is the least common multiple of the task periods, and the minor frame
divides every period (often their greatest common divisor). For tasks at 25, 50 and 100 ms, a 25 ms minor
frame and a 100 ms major frame give four minor frames:

```c
#define MINOR_FRAME_US 25000u    /* 25 ms minor frame */
#define MINOR_FRAMES   4u        /* major frame = 100 ms */

typedef void (*task_fn)(void);
struct minor_frame { task_fn task[3]; unsigned n; };

/* Built offline: attitude every frame (25 ms), navigation every other
 * frame (50 ms), display once per major frame (100 ms). */
static const struct minor_frame schedule[MINOR_FRAMES] = {
    { { attitude_25ms, navigation_50ms }, 2 },
    { { attitude_25ms, display_100ms },   2 },
    { { attitude_25ms, navigation_50ms }, 2 },
    { { attitude_25ms },                  1 },
};

void cyclic_executive(unsigned major_frames)
{
    for (unsigned m = 0; m < major_frames; m++) {
        for (unsigned f = 0; f < MINOR_FRAMES; f++) {
            wait_for_frame_start();             /* timer marks each 25 ms boundary */
            uint32_t start = now_us();
            for (unsigned k = 0; k < schedule[f].n; k++)
                schedule[f].task[k]();
            if (now_us() - start > MINOR_FRAME_US)
                frame_overrun(f);               /* a WCET assumption was wrong */
        }
    }
}
```

Spreading the 50 ms and 100 ms tasks across different frames balances the load. The schedule is valid if,
in every minor frame, the WCETs of its functions add up to less than the frame length, with margin for
timer and frame-switch overhead. An overrun means a WCET assumption was wrong. That is a design error, not
a condition to absorb, so it's reported through health monitoring and handled as a fault.

| Strengths | Weaknesses |
|---|---|
| Completely deterministic: the same order every major frame | Long tasks must be split by hand to fit frames |
| No preemption, so no shared-data races between tasks | Changing one rate can mean rebuilding the whole table |
| Trivial to verify: check each frame's total WCET | Sporadic events wait for their slot, adding latency |
| Tiny run-time: a table and a timer | Periods must fit a common frame structure |

ARINC 653 partition scheduling is a cyclic schedule at a higher level: partitions get fixed windows in a
repeating major frame, and inside each partition another scheduler, often priority-based, runs its
processes.

## Fixed-priority preemptive scheduling

The other common approach gives each task a fixed priority and lets a higher-priority task preempt a lower
one. With **rate-monotonic** priority assignment (shorter period, higher priority), which is optimal among
fixed-priority schemes when deadlines equal periods, there are two classic tests:

```c
struct task { uint32_t c, t, d; };   /* WCET, period, deadline (same unit) */

/* Liu and Layland: n tasks with U <= n(2^(1/n) - 1) always meet their deadlines
 * under rate-monotonic priorities (when deadline = period). Sufficient only. */
int rm_utilisation_test(const struct task *ts, int n)
{
    double u = 0;
    for (int i = 0; i < n; i++)
        u += (double)ts[i].c / ts[i].t;
    return u <= n * (pow(2.0, 1.0 / n) - 1.0);
}

/* Exact response-time analysis for fixed priorities; ts[] sorted from highest
 * priority. Returns the worst-case response time of task i, or 0 if it misses. */
uint32_t response_time(const struct task *ts, int i)
{
    uint32_t r = ts[i].c, prev = 0;
    while (r != prev) {
        prev = r;
        r = ts[i].c;
        for (int j = 0; j < i; j++)
            r += ((prev + ts[j].t - 1) / ts[j].t) * ts[j].c;   /* ceil(prev/Tj) * Cj */
        if (r > ts[i].d)
            return 0;
    }
    return r;
}
```

Take three tasks with (WCET, period) of (1, 4), (2, 6) and (3, 12) ms. Utilisation is 0.25 + 0.333 + 0.25 =
0.833, above the bound for three tasks (0.780), so the utilisation test can't decide. Response-time analysis
iterates for the lowest-priority task: 3 → 6 → 7 → 9 → 10 → 10 ms. It converges at 10 ms, within its 12 ms
deadline, so the set is schedulable. Raise that task's WCET to 6 ms and the iteration passes 12 ms: a
deadline miss.

The basic analysis assumes independent tasks. Real systems add **blocking** from shared resources (bounded
with priority ceiling or priority inheritance protocols, see the RTOS lessons), interrupt handlers, release
jitter and context-switch overheads, each as extra terms in the response-time equation.

## Worst-case execution time

Every schedulability argument is only as good as its WCETs. A task's execution time varies with input data
(paths through the code, loop counts) and with hardware state (caches, pipelines, branch predictors, bus
contention). There are two families of methods:

- **Static analysis** computes a bound from the binary and a model of the processor, without running the
  code: control-flow reconstruction, loop bounds (from annotations or analysis), and abstract interpretation
  of cache and pipeline states, then a longest-path search. The bound is safe if the processor model is
  correct, but it needs a processor whose timing can be modelled. That is increasingly hard for complex
  cores.
- **Measurement-based** analysis runs the code on the target under stress tests and records the longest
  times (high-water marks), then adds a margin. It works on any processor but can't prove the worst case
  was observed. **Hybrid** methods measure small code segments and combine them with static path analysis.

To make WCET analysable and smaller:

- bound every loop, and avoid recursion and dynamic allocation;
- keep worst-case paths short, not just average paths;
- lock critical code and data in cache or use tightly coupled memory, or disable features whose timing
  can't be bounded;
- measure on the real target, with caches flushed or polluted, and with interrupts and DMA active.

## Multicore interference

On a multicore processor, a task's execution time also depends on what the other cores are doing: they share
caches, the interconnect, memory controllers and I/O. A task whose WCET was 2 ms alone can take several
times longer while another core streams through memory. These **interference channels** can make
single-core timing evidence worthless.

Guidance for certifying multicore processors (originally the CAST-32A position paper, now the FAA's AC
20-193 and EASA's AMC 20-193) asks applicants to identify the interference channels, mitigate them (cache
partitioning, memory bandwidth regulation, disabling shared resources, time partitioning across cores) and
verify execution times with the interference present. In practice, many projects run critical software on
one core, or schedule cores in lockstep time windows, until they can show bounded interference.

## Common mistakes

- **Using average or typical execution times** in the schedulability analysis.
- **Measuring WCET with warm caches** and no other activity, then running in a system with interrupts, DMA
  and other cores.
- **Unbounded loops** whose iteration count depends on external data, such as a retry loop waiting for a
  device.
- **Ignoring blocking**: a high-priority task waiting for a lock held by a low-priority one, which is
  missing from the response-time calculation.
- **No overrun detection**, so a broken WCET assumption shows up as an occasional, unexplained glitch
  instead of a reported fault.
