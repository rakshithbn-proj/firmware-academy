## A high-priority task waiting on a low one

Fixed-priority scheduling promises that the highest-priority ready task runs. Shared resources can
break that promise. Take three tasks:

- **H** (high): a control loop that sometimes needs the shared SPI bus.
- **M** (medium): a long computation that does not touch the bus.
- **L** (low): a logger that also uses the bus.

```text
time ─────────────────────────────────────────────────────────────────►
L:  ██ takes SPI lock ██                          ██ releases ██
H:        wakes, needs SPI → BLOCKED ·····························█ runs
M:              wakes ████████████████████████████
```

1. L takes the SPI mutex.
2. H wakes and preempts L, tries to take the mutex, and blocks. So far this is expected: H waits for
   L's short critical section. That wait is *bounded* priority inversion.
3. M wakes. It outranks L, so it preempts L and runs for as long as it likes.
4. L cannot run to release the lock, so H waits for all of M too.

H now waits on a task it has nothing to do with, for a time with no upper bound. That is
**unbounded priority inversion**. It shows up as rare, load-dependent deadline misses that are almost
impossible to reproduce on the bench.

## The Mars Pathfinder story

In 1997 the Mars Pathfinder lander kept resetting itself shortly after landing. Under VxWorks, a
high-priority bus-management task shared a mutex-protected resource with a low-priority
meteorological task. Medium-priority communications tasks preempted the low one while it held the
lock. The high-priority task missed its deadline, and a watchdog reset the system.

The mutex had been created with priority inheritance **disabled**. Engineers enabled it by uploading
a small patch to the spacecraft, and the resets stopped. The lesson: the protocol existed, and
leaving it off was a configuration decision nobody had revisited.

## Priority inheritance

While a task holds a mutex that a higher-priority task is waiting for, the holder **inherits** the
waiter's priority. In the example, L runs at H's priority as soon as H blocks, so M cannot preempt
it. L finishes its critical section, releases the lock, drops back to low priority, and H runs.

```text
L:  ██ lock ██▓▓▓▓ (now at H's priority) ▓▓ release ██
H:        blocks ··········· runs immediately after release
M:              wakes, waits (L outranks it now)
```

FreeRTOS mutexes (`xSemaphoreCreateMutex`) do this automatically; binary semaphores do not. Zephyr's
`k_mutex` and POSIX mutexes created with `PTHREAD_PRIO_INHERIT` do too.

Inheritance bounds H's wait to the duration of L's critical section, plus any chained critical
sections. Chains happen when L itself is waiting on another lock held by an even lower task, so
nested locks make the bound harder to compute.

## Priority ceiling

The **priority ceiling protocol** assigns each mutex a ceiling: the priority of the highest task that
ever uses it. A task that takes the mutex runs at the ceiling for as long as it holds it, whether or
not anyone is waiting.

- A task can never be blocked by more than one lower-priority critical section.
- Deadlock between tasks that use ceiling mutexes is impossible, because no task can hold a lock that
  a higher-ceiling holder would then need.
- The cost: the priority boost happens on every lock, and you must know every user of every lock in
  advance. That is easy to state in safety-critical designs and harder in large, changing codebases.

The *immediate ceiling* variant (used by OSEK/AUTOSAR OS resources and POSIX
`PTHREAD_PRIO_PROTECT`) is the common implementation.

## Deadlock

Deadlock is the other classic failure. Two tasks each hold one lock and wait for the other's:

```c
/* Task A */                       /* Task B */
take(spi_lock);                    take(flash_lock);
take(flash_lock);  /* waits */     take(spi_lock);   /* waits: both stuck forever */
```

All four conditions must hold for deadlock: mutual exclusion, hold-and-wait, no preemption of locks,
and a circular wait. Break any one and it cannot happen. In practice:

- **Lock ordering.** Give every lock a rank and always take them in increasing order. Here, if both
  tasks take `spi_lock` before `flash_lock`, the cycle cannot form. Write the order down next to the
  lock definitions.
- **Timeouts.** Take with a timeout and treat expiry as an error you log and recover from. It turns a
  silent hang into a diagnosable fault.
- **Fewer locks.** Give each resource one owning task that serves requests from a queue. One owner
  means no lock, and no lock means neither inversion nor deadlock.
- **Short critical sections.** Never call something that might block while holding a lock.

## Designing it out

1. Use mutexes, never binary semaphores, for mutual exclusion, so inheritance is on.
2. Keep critical sections short and free of blocking calls.
3. Document the lock order; check it in code review.
4. Prefer resource-owner tasks with queues for anything slow, such as buses and flash.
5. Use the watchdog as the last line of defence, and log *why* it fired: which task missed its
   check-in.

## References

- L. Sha, R. Rajkumar and J. P. Lehoczky, "Priority Inheritance Protocols: An Approach to Real-Time Synchronization", *IEEE Transactions on Computers* 39(9), 1990.
- G. Reeves, "What really happened on Mars?" (1997), the Pathfinder team's own account.
- T. P. Baker, "Stack-Based Scheduling of Realtime Processes", *Real-Time Systems* 3(1), 1991 (the stack resource policy, a ceiling protocol).
