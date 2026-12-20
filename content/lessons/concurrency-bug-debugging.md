## The idea

A concurrency bug needs two things to line up in time. That makes it rare, sensitive to load, compiler
and hardware, and likely to vanish when you add a print or attach a debugger. You can't fix what you
can't reproduce, so the method is to **turn rare timing into frequent timing, then prove the fix
statistically**:

1. **Make it happen more often:** stress (many iterations, threads released together, more threads than
   cores, background load) and **fault injection** that widens the suspected window.
2. **Let tools find it without luck:** ThreadSanitizer and lockdep reason about *possible* interleavings,
   so they report bugs that did not actually fail in this run.
3. **Read the state of a hang:** thread backtraces, lock owners and RTOS task states.
4. **Make the smallest correct fix**, and show the failure rate going from measurable to zero across
   enough trials.

## Why it matters

Multicore SoCs, RTOS tasks with interrupts, and Linux drivers with IRQ handlers, workqueues and
user-space callers are all concurrent. Senior interviews at NVIDIA, Qualcomm and Arm expect you to
diagnose a deadlock from backtraces, know what lockdep and TSan report, and explain priority inversion
and torn reads. "I added a delay and it stopped" is a red flag in an interview and a latent field
failure in a product.

## Reproduce: widen the window

A check-then-act bug: two threads look for a free slot, and both may claim the same one.

```c
int claim_slot_buggy(int id) {
    for (int i = 0; i < SLOTS; i++) {
        if (owner[i] == 0) {                  /* check ... */
            if (widen == 1) sched_yield();    /* fault injection: widen the window */
            if (widen == 2) usleep(100);
            owner[i] = id;                    /* ... then act: another thread may have claimed it */
            return i;
        }
    }
    return -1;
}
```

Each trial creates two threads, releases them together with a `pthread_barrier_t`, and fails if both get
the same slot. Measured on the build VM, 10,000 trials per row, two runs:

| Variant | Failures per 10,000 |
|---|---|
| buggy | 1–4 |
| buggy + `sched_yield()` in the window | 47–272 |
| buggy + `usleep(100)` in the window | 9,992–9,994 |
| fixed (check and act under one mutex) | 0 |

That is the core technique. A 1-in-3,000 bug that needs hours of soak testing becomes a 99.9 % failure
in seconds once you put a delay where you suspect the window is. If the delay *doesn't* raise the rate,
your hypothesis about where the window is is wrong, which is also useful. On an RTOS, the equivalent is
a busy-wait or an extra interrupt fired from a timer at a chosen point. In the Linux kernel, the
fault-injection framework and `msleep()` in a debug build play the same role.

**How many clean runs prove a fix?** If the bug fails with probability *p* per trial, *n* clean trials
make it 95 % likely the fix works when (1 − *p*)ⁿ < 0.05, which is about *n* = 3/*p* (the "rule of three").
A 1-in-3,000 bug needs about 9,000 clean trials. With the window widened to 99.9 %, a handful will do.
Always prove a fix against the amplified reproduction.

## Find it without luck: ThreadSanitizer

TSan instruments memory accesses and tracks happens-before relations. It reports a race whenever two
threads access the same location without synchronisation and at least one access is a write, even if
the values happened to come out right. One run of the buggy code (`-fsanitize=thread`):

```text
WARNING: ThreadSanitizer: data race (pid=29863)
  Read of size 4 at 0x559072210130 by thread T1:
    #0 claim_slot_buggy .../conc.c:17
    #1 worker .../conc.c:43
  Previous write of size 4 at 0x559072210130 by thread T2:
    #0 claim_slot_buggy .../conc.c:20
    #1 worker .../conc.c:43
```

Line 17 is the check and line 20 is the act. It also finds **lock-order inversions**: one path takes A
then B, another takes B then A. It reported this even though the two paths ran one after the other in
this run and could not actually deadlock:

```text
WARNING: ThreadSanitizer: lock-order-inversion (potential deadlock) (pid=29863)
  Cycle in lock order graph: M0 (0x559072210080) => M1 (0x559072210040) => M0
  Mutex M1 acquired here while holding mutex M0 in thread T3:
    #1 path_ab .../conc.c:60
  Mutex M0 acquired here while holding mutex M1 in thread T4:
    #1 path_ba .../conc.c:62
```

The Linux kernel's equivalent is **lockdep** (`CONFIG_PROVE_LOCKING`). It records the order in which
lock *classes* are taken and warns the first time an ordering could deadlock, with messages such as
`WARNING: possible circular locking dependency detected`, `WARNING: possible recursive locking
detected`, and `WARNING: inconsistent lock state` (a lock taken both in IRQ context and with IRQs
enabled). `KCSAN` is the kernel's data-race detector. Run CI kernels with them enabled; a lockdep splat
is a bug even if nothing hung.

Limits: TSan slows code by roughly 5–15× and doesn't understand hand-rolled synchronisation (inline
assembly, interrupt masking on an MCU), and both tools only see the code paths that run.

## Read the state of a hang

The same two paths in a loop deadlocked within 3 seconds. Attaching GDB to the hung process with
`thread apply all bt` (abridged):

```text
  2    Thread ... "conc_g" futex_wait (private=0, expected=2, futex_word=0x564ff4c730c0 <lock_a>) ...
  3    Thread ... "conc_g" futex_wait (private=0, expected=2, futex_word=0x564ff4c73100 <lock_b>) ...
Thread 3 ...:
#3  ___pthread_mutex_lock (mutex=0x564ff4c73100 <lock_b>) at ./nptl/pthread_mutex_lock.c:93
Thread 2 ...:
#3  ___pthread_mutex_lock (mutex=0x564ff4c730c0 <lock_a>) at ./nptl/pthread_mutex_lock.c:93
```

Every thread is blocked in a lock call and the process uses no CPU (`State: S (sleeping)`). That is a
**deadlock**. In glibc, `print lock_a.__data.__owner` gives the thread ID that holds each mutex, which
completes the cycle: thread 3 holds A and wants B, thread 2 holds B and wants A.

| State | Looks like | Typical cause |
|---|---|---|
| **Deadlock** | all involved threads blocked, 0 % CPU | cycle in lock order; waiting on something only you can signal |
| **Livelock** | threads running at 100 % CPU, no progress | retry or back-off loops that keep colliding (trylock-and-release) |
| **Starvation** | one thread never runs, the rest progress | priorities, unfair locks, a busy high-priority task |
| **Priority inversion** | a high-priority task waits far longer than its critical section | a medium-priority task pre-empts the low-priority lock holder |
| **Lost wakeup** | a thread sleeps forever although the condition is true | the condition is checked outside the lock, or the signal is sent before the wait |

On an RTOS, the equivalent of `thread apply all bt` is your debugger's RTOS awareness (OpenOCD,
J-Link, Ozone or Tracealyzer): each task's state, what it is blocked on, and the mutex holder. FreeRTOS
mutexes record their holder and implement priority inheritance; binary semaphores do not, so using a
semaphore as a lock invites priority inversion.

Prevention, in order of preference: one lock where possible; a documented global lock order, enforced
by lockdep or by code review; never call out (callbacks, allocation, blocking I/O) while holding a lock;
timeouts on lock acquisition in safety code, with a defined failure response.

## Firmware-specific races

- **ISR vs task:** a read-modify-write of a shared variable, or of a peripheral register, in a task can
  be interrupted by an ISR that writes the same thing. Use a short critical section, a single atomic
  store, or set/clear registers designed for this (`BSRR` on STM32 GPIO), or bit-banding on Cortex-M3/M4.
- **Torn multi-word values:** a 64-bit value on a 32-bit core takes two accesses. A classic case is a
  64-bit microsecond timestamp built from a 32-bit hardware counter and an overflow count kept by an ISR:

```c
// Buggy: if the counter wraps between the two reads, the result goes back by 2^32 us.
uint64_t now_us_buggy(void) {
    uint32_t lo = read_hw();
    uint32_t hi = overflow_count;
    return ((uint64_t)hi << 32) | lo;
}

// Fixed: read high, low, high again; retry if an overflow happened in between.
uint64_t now_us(void) {
    uint32_t hi, lo;
    do {
        hi = overflow_count;
        lo = read_hw();
    } while (hi != overflow_count);
    return ((uint64_t)hi << 32) | lo;
}
```

The host test wraps the counter between the two reads. The buggy version returned a value
4,294,967,296 µs (≈ 71.6 minutes) ahead; the fixed one retried and advanced by 21 µs. (With the reads in
the other order, the buggy version jumps *back* instead.) One more subtlety: if this runs with interrupts
masked, the overflow ISR cannot run, so also check the timer's pending-overflow flag.

## Debug this

*Scenario: a data logger's timestamps occasionally jump backwards by about 71 minutes, roughly once a
day, then continue normally. It happens more often when the CAN bus is busy.*

Diagnosis: 71.6 minutes is 2³² µs, the signature of a torn read between a 32-bit hardware counter and a
software overflow count. Busy CAN means more interrupts and pre-emption, which makes landing in the
two-instruction window more likely. Confirm it by adding a debug check that the timestamp never
decreases, with a breakpoint or trace on violation. Then widen the window with an injected delay between
the two reads, and the jump appears within minutes. Fix: the hi–lo–hi retry pattern (or a 64-bit
hardware timer, or reads in a critical section). Prove it: the amplified reproduction runs clean for
hours, and the monotonicity check stays enabled in test builds.

## Interview answer

> **"How do you debug an intermittent race that shows up once a week?"**
> "I start by making it frequent. I identify the suspected window from the symptoms and code review,
> then stress it: threads released together, load, more threads than cores. Then I inject a delay into
> the suspected window. If the rate jumps from once a week to every run, I've confirmed where the race
> is. In parallel, I run the code under ThreadSanitizer, or lockdep and KCSAN in the kernel, because
> they report races and lock-order inversions that didn't actually fail. For a hang, I take all thread
> backtraces and lock owners to classify it as deadlock, livelock or priority inversion. The fix is the
> smallest change that makes the invariant hold, like moving the check and the act under one lock, and I
> prove it on the amplified reproduction with enough trials: about three divided by the original failure
> rate for 95 % confidence."

## References

- Clang documentation: ThreadSanitizer; K. Serebryany and T. Iskhodzhanov, "ThreadSanitizer: data race
  detection in practice", WBIA 2009.
- Linux v6.17: `kernel/locking/lockdep.c`; `Documentation/locking/lockdep-design.rst`;
  `Documentation/dev-tools/kcsan.rst`; `Documentation/fault-injection/`.
- L. Sha, R. Rajkumar, J. Lehoczky, "Priority Inheritance Protocols: An Approach to Real-Time
  Synchronization", *IEEE Transactions on Computers* 39(9), 1990.
- GDB manual: "Debugging Programs with Multiple Threads".
- FreeRTOS documentation: mutexes and priority inheritance.
- P. E. McKenney, *Is Parallel Programming Hard, And, If So, What Can You Do About It?* (free, from
  kernel.org).
