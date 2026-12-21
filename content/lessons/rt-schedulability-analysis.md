## The idea

A real-time system is correct only if every task finishes before its deadline in the **worst case**.
Testing samples a few interleavings and can't prove that. Schedulability analysis can: given each task's
worst-case execution time and arrival pattern, it computes a bound on each task's response time.

The standard model, for each task *i*:

| Symbol | Meaning |
|---|---|
| *Cᵢ* | worst-case execution time (WCET) |
| *Tᵢ* | period, or minimum inter-arrival time for sporadic tasks |
| *Dᵢ* | relative deadline, often equal to *Tᵢ* |
| *Jᵢ* | release jitter: how late the task may become ready after its nominal arrival |
| *Bᵢ* | blocking: the longest time a lower-priority task can delay it, through shared resources |

On a single core with **fixed-priority pre-emptive** scheduling, which is what every RTOS provides, the
worst case for a task occurs when it is released at the same time as all higher-priority tasks (the
*critical instant*, Liu and Layland 1973). Analysing that one scenario covers all others.

## Why it matters

Senior embedded interviews ask you to assign priorities, apply the utilisation bound, and explain why a
task set above 69 % can still be schedulable. Aerospace and automotive projects need timing analysis as
certification evidence: DO-178C requires worst-case timing to be verified, and ISO 26262 lists freedom
from timing interference among the properties to argue. And priority inversion has taken down real
systems.

## Priority assignment

- **Rate-monotonic (RM):** shorter period means higher priority. Optimal among fixed-priority
  assignments when *D* = *T*: if any fixed priority order works, RM works.
- **Deadline-monotonic (DM):** shorter deadline means higher priority. Optimal when *D* ≤ *T*
  (Leung and Whitehead, 1982).
- Neither is "importance". A long-period critical task gets a low priority under RM, and that is correct
  as long as the analysis says it meets its deadline. When criticality must override timing, use
  partitioning (see [ARINC 653 Partitioning](/lessons/arinc-653-partitioning)) or mixed-criticality designs, not ad-hoc priorities.

## Utilisation bounds: quick but only sufficient

Total utilisation *U* = Σ *Cᵢ*/*Tᵢ*. Liu and Layland proved that RM meets all deadlines if

*U* ≤ *n*(2^(1/*n*) − 1)

which is 0.828 for 2 tasks, 0.780 for 3, and tends to ln 2 ≈ 0.693 as *n* grows. The **hyperbolic bound**
∏(*Uᵢ* + 1) ≤ 2 (Bini, Buttazzo and Buttazzo, 2003) is slightly less pessimistic. Both are *sufficient*,
not *necessary*: failing them means "unknown", not "unschedulable". Harmonic periods (each period
divides the next) are schedulable under RM up to *U* = 1, which is one reason flight software picks
periods like 5, 10, 20 and 40 ms.

## Exact response-time analysis

The worst-case response time of task *i* is the fixed point of

*w* = *Cᵢ* + *Bᵢ* + Σ_(j ∈ hp(i)) ⌈(*w* + *Jⱼ*) / *Tⱼ*⌉ · *Cⱼ*,  then *Rᵢ* = *w* + *Jᵢ*

Each higher-priority task *j* pre-empts *i* once per release during the window. Iterate from *w* = *Cᵢ* +
*Bᵢ* until it stops changing (schedulable if *Rᵢ* ≤ *Dᵢ*), or exceeds the deadline:

```c
// Tasks sorted by priority, highest first (index 0). Times in integer ticks.
struct task { long C, T, D, J, B; };   /* WCET, period, deadline, release jitter, blocking */
```

```c
long response_time(const struct task *t, int i) {
    long w = t[i].C + t[i].B, prev = -1;
    while (w != prev) {
        prev = w;
        w = t[i].C + t[i].B;
        for (int j = 0; j < i; j++)
            w += ((prev + t[j].J + t[j].T - 1) / t[j].T) * t[j].C;   /* ceiling division */
        if (w + t[i].J > t[i].D) return -1;
    }
    return w + t[i].J;
}
```

**Worked example, set A** (*C*, *T* = *D*): τ1 = (1, 4), τ2 = (2, 6), τ3 = (3, 12). *U* = 0.833, above the
3-task bound of 0.780, so the bound says nothing. For τ3, the iteration goes 3 → 6 → 7 → 9 → 10 → 10:

| Task | *R* (analysis) | *R* (simulation) | *D* |
|---|---|---|---|
| τ1 | 1 | 1 | 4 |
| τ2 | 3 | 3 | 6 |
| τ3 | 10 | 10 | 12 |

The "simulation" column comes from a tick-by-tick simulation of the pre-emptive scheduler from the
critical instant, included in the tested source as a cross-check. The analysis is exact here, and the
set is schedulable with 2 ticks of margin on τ3.

## Blocking and priority inversion

When tasks share a resource under a mutex, a lower-priority task can delay a higher-priority one. That
delay is the blocking term *Bᵢ* in the equation above. How unbounded inversion happens, and how
inheritance and the ceiling protocol stop it, is covered in
[Priority Inversion and Deadlock](/lessons/priority-inversion). For the analysis, what matters is how
large each protocol lets *Bᵢ* become:

| Protocol | Worst-case blocking *Bᵢ* |
|---|---|
| None (plain mutex) | unbounded: medium-priority tasks can run in between, so no *Bᵢ* can be written down |
| Priority inheritance (PIP) | can chain: up to one critical section per lower-priority task or per resource |
| Priority ceiling (PCP), immediate ceiling | **one** critical section: the longest of any lower-priority task on a resource with ceiling ≥ *i*'s priority |

**Set C:** set A, where τ3 holds a lock that τ1 also uses (a 1-tick critical section, immediate ceiling).
That gives *B*1 = 1, and also *B*2 = 1, since τ2 can be delayed while τ3 runs at the ceiling. Add a release
jitter of 1 tick to τ1. Result: *R*1 = 3, *R*2 = 5, *R*3 = 10, all still within deadlines.

Practical inputs to the model: **ISRs** are the highest-priority "tasks" (include their *C* and minimum
inter-arrival time); add context-switch time to each *C*; a tick-driven RTOS adds up to one tick of
release jitter for timer-released tasks; critical sections with interrupts disabled block *everything*.

## EDF: optimal, but think about overload

**Earliest deadline first** runs the ready job with the nearest absolute deadline. On one core it is
optimal: with *D* = *T*, a task set is schedulable if and only if *U* ≤ 1. With *D* < *T*, use the
**processor-demand test**: for every interval length *t* up to a bound, the demand Σ (⌊(*t* − *Dᵢ*)/*Tᵢ*⌋ + 1)·*Cᵢ*
(over tasks with *Dᵢ* ≤ *t*) must not exceed *t* (Baruah, Rosier and Howell, 1990):

```c
int edf_schedulable(const struct task *t, int n, long L) {
    for (long x = 1; x <= L; x++) {
        long demand = 0;
        for (int i = 0; i < n; i++)
            if (x >= t[i].D) demand += ((x - t[i].D) / t[i].T + 1) * t[i].C;
        if (demand > x) return 0;
    }
    return 1;
}
```

**Set B:** τ1 = (2, 5), τ2 = (4, 7), *U* = 0.971. Under RM, τ2's response time exceeds 7: the analysis
returns −1, and the simulation sees τ2's first job unfinished when its second job is released at *t* = 7.
Under EDF the demand test passes, and a separate EDF simulation over the 35-tick hyperperiod had zero
misses.

So why does most safety-critical software use fixed priorities or cyclic schedules? **Overload
behaviour.** If a task overruns, fixed priority sacrifices the lowest-priority tasks predictably, while
the critical high-priority ones keep their timing. EDF can miss deadlines across many tasks in a cascade
(the domino effect). Certification also prefers simpler, statically analysable schedules. Linux's
`SCHED_DEADLINE` combines EDF with a **constant bandwidth server**, which reserves each task's budget and
throttles overruns, restoring isolation.

**Multicore** changes everything: global scheduling loses the simple bounds (Dhall's effect), and
shared caches, buses and memory controllers make *C* depend on what other cores do. Most certified
systems partition tasks statically to cores and analyse each core separately, plus interference (see
[Deterministic Scheduling and WCET](/lessons/deterministic-scheduling-wcet)).

## Debug this

*The case: a controller runs set A (τ1 = (1, 4), τ2 = (2, 6), τ3 = (3, 12)), and the design review accepted
the analysis above: R3 = 10, two ticks of margin. On the bench, τ3 occasionally misses its deadline, and
only when CAN traffic is heavy. Total utilisation, including the CAN receive ISR, is 93 %, so the team
assumes the misses are a measurement artefact.*

Diagnosis: the model left out two inputs that the list above says to include. The CAN receive ISR runs for
up to 1 tick, at most once every 10 ticks, at a priority above every task. τ1 and τ2 are released by the
RTOS tick, which adds up to 1 tick of release jitter. Utilisation is unchanged by jitter and is still
below 1, which is why it reassured nobody correctly: it is only a necessary condition. Rerun the
response-time analysis with the ISR as the highest-priority task and *J* = 1 on τ1 and τ2:

| Task | *R* | *D* |
|---|---|---|
| CAN ISR (1, 10) | 1 | 10 |
| τ1 (1, 4), *J* = 1 | 3 | 4 |
| τ2 (2, 6), *J* = 1 | 6 | 6 (no margin) |
| τ3 (3, 12) | iteration 3 → 7 → 10 → 11 → 12 → 15: **misses** | 12 |

The misses are real, and the analysis predicts them once it has the right inputs. The fix starts with the
model, then buys margin. Releasing τ1 and τ2 from a hardware timer removes the jitter, but only brings
R3 to exactly 12, with no margin. Moving half of τ2's work elsewhere (*C*2 = 1) brings R3 to 9. The general
lesson: ISRs, release jitter, context-switch time and interrupts-disabled sections are part of the task
set. A schedulability argument that leaves them out proves nothing about the real system.

## Interview answer

> **"How do you know your RTOS tasks will meet their deadlines?"**
> "I model each task with its WCET, period or minimum inter-arrival time, deadline, jitter and the
> blocking it can suffer, including ISRs as the highest-priority load. I assign priorities
> deadline-monotonically. A quick check is the Liu and Layland bound, about 78 % for three tasks, but it's
> only sufficient, so I run exact response-time analysis: iterate R = C + B + the sum of ceiling of R
> over T times C for higher-priority tasks, until it converges, and compare R with D. Shared resources use
> priority ceiling or inheritance, so blocking is bounded to one critical section. The WCETs come from
> measurement with margin, or static analysis on certified projects, and I confirm on target with
> tracing. EDF can schedule up to 100 % utilisation, but I'd normally choose fixed priorities in safety
> code for their predictable overload behaviour."

## References

- C. L. Liu and J. W. Layland, "Scheduling Algorithms for Multiprogramming in a Hard-Real-Time
  Environment", *Journal of the ACM* 20(1), 1973.
- M. Joseph and P. Pandya, "Finding Response Times in a Real-Time System", *The Computer Journal*
  29(5), 1986.
- N. Audsley, A. Burns, M. Richardson, K. Tindell, A. Wellings, "Applying New Scheduling Theory to
  Static Priority Pre-emptive Scheduling", *Software Engineering Journal* 8(5), 1993.
- L. Sha, R. Rajkumar, J. Lehoczky, "Priority Inheritance Protocols: An Approach to Real-Time
  Synchronization", *IEEE Transactions on Computers* 39(9), 1990.
- E. Bini, G. Buttazzo, G. Buttazzo, "Rate Monotonic Analysis: The Hyperbolic Bound", *IEEE
  Transactions on Computers* 52(7), 2003.
- S. Baruah, L. Rosier, R. Howell, "Algorithms and Complexity Concerning the Preemptive Scheduling of
  Periodic, Real-Time Tasks on One Processor", *Real-Time Systems* 2(4), 1990.
- G. Buttazzo, *Hard Real-Time Computing Systems*, 3rd ed., Springer, 2011.
- G. Reeves, "What really happened on Mars?", account of the Pathfinder priority inversion (1997).
- Linux kernel documentation: `Documentation/scheduler/sched-deadline.rst`.
