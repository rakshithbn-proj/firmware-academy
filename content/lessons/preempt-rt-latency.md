## Real-time means bounded, not fast

A real-time system must respond within a deadline every time. Average speed does not matter; the
**worst case** does. A 1 kHz motor control loop that usually wakes 20 µs late but occasionally 3 ms late
will eventually miss a deadline, and on a machine that may mean a fault or damage.

Standard Linux is optimised for throughput and fairness, and its worst-case latency is unbounded in
practice: long kernel paths run with preemption or interrupts disabled. **PREEMPT_RT** turns Linux into
a system whose worst-case latency is low and measurable. It was developed out of tree for about twenty
years and merged into the mainline kernel in version 6.12, initially for x86, arm64 and RISC-V. Enable
it with `CONFIG_PREEMPT_RT` (the "Fully Preemptible Kernel (Real-Time)" preemption model); `uname -v`
then contains `PREEMPT_RT`.

| Preemption model | Kernel code can be preempted | Typical use |
|---|---|---|
| `PREEMPT_NONE` | Only where it sleeps or returns to user space | Servers, throughput |
| `PREEMPT_VOLUNTARY` | Also at explicit preemption points | Desktops (a common distribution default) |
| `PREEMPT` | Anywhere except regions holding spinlocks or with preemption/IRQs disabled | Low-latency desktops, many embedded systems |
| `PREEMPT_RT` | Almost everywhere, including most code holding locks and running interrupt handlers | Hard latency requirements |

## Where latency comes from

The **wake-up latency** of a real-time task is the time between the event (a timer expiring, an
interrupt firing) and the task running. On a standard kernel it is the sum of:

- **Interrupts-off and preemption-off regions** in the kernel, including every region that holds a
  spinlock. A long one on another path delays your task even though your task has the highest priority.
- **Interrupt handlers and softirqs** (networking, block I/O, timers), which run before any task, at
  any priority, for as long as they take.
- **Priority inversion**: a low-priority task holds a lock your task needs while a medium-priority task
  keeps it from running.
- **Hardware and firmware**: CPU idle-state exit times, frequency changes, cache and TLB misses, and on
  x86, System Management Interrupts that stop the CPU invisibly to the operating system.
- **The application itself**: page faults, memory allocation, blocking I/O, or a mutex held by a
  lower-priority thread.

## What PREEMPT_RT changes

1. **Sleeping spinlocks.** `spinlock_t` and `rwlock_t` become locks based on `rt_mutex`: a task that
   cannot get one sleeps instead of spinning, and the code holding one stays preemptible. Only
   `raw_spinlock_t` remains a true spinning lock with preemption disabled, used in the few places that
   must not sleep (the scheduler, interrupt controller code, low-level timer code).
2. **Priority inheritance.** When a high-priority task blocks on an `rt_mutex`-based lock, the owner
   temporarily runs at the waiter's priority, so a medium-priority task cannot cause unbounded inversion.
3. **Forced threaded interrupts.** Almost every interrupt handler runs in a kernel thread named
   `irq/<number>-<name>`, scheduled `SCHED_FIFO` at priority 50 by default. Only a minimal hardware
   handler runs in interrupt context. Interrupt handling now has a priority, and it can be lower than
   your control task's.
4. **Softirqs in thread context.** Networking and other softirq work runs preemptibly in threads instead
   of at the tail of every interrupt.
5. **Fewer long atomic regions.** Code that disabled preemption or interrupts for long stretches was
   reworked, and per-CPU data is protected with `local_lock_t`, which is a real lock on RT.

The cost is some throughput: more context switches, lock operations that can sleep and wake. For a
control system that trade is the point.

### What it means for driver code

Most drivers work unchanged, but some patterns break:

- **`spin_lock_irqsave()` no longer disables interrupts** on RT; it takes a sleeping lock. Code that
  relied on it to stop a handler from running on the same CPU still works, because the handler is a
  thread that needs the same lock.
- **Never take a `spinlock_t` where sleeping is impossible**: inside a `raw_spinlock_t`, after
  `local_irq_disable()` or `preempt_disable()`, or in a handler requested with `IRQF_NO_THREAD`.
  `CONFIG_DEBUG_ATOMIC_SLEEP` and lockdep report these as "sleeping function called from invalid
  context" or invalid wait context.
- **Do not convert locks to `raw_spinlock_t` to silence warnings.** Raw locks are for short, bounded
  sections; every one adds to the system's worst-case latency.
- **Keep the hard handler minimal** and do the work in the threaded handler, which is how well-written
  drivers already look.

## Measuring with cyclictest

**cyclictest** (from the `rt-tests` package) starts high-priority threads that sleep until an absolute
time, then measure how late they woke up, over and over:

```sh
cyclictest --mlockall --smp --priority=80 --interval=1000 --distance=0 --duration=5
```

`--smp` starts one thread per CPU, pinned to it; `--interval=1000` wakes every 1000 µs; `--priority=80`
uses `SCHED_FIFO` priority 80. This output was captured on a cloud virtual machine with a standard
kernel:

```text
# /dev/cpu_dma_latency set to 0us
T: 0 ( 6964) P:80 I:1000 C:   4998 Min:     10 Act:   55 Avg:   54 Max:    1097
T: 1 ( 6965) P:80 I:1000 C:   4988 Min:     16 Act:   58 Avg:   57 Max:    2083
T: 2 ( 6966) P:80 I:1000 C:   4979 Min:     17 Act:  212 Avg:   61 Max:    3445
T: 3 ( 6967) P:80 I:1000 C:   4976 Min:     13 Act:   63 Avg:   61 Max:    2720
```

Each line is one thread: `C` is the number of cycles, and `Min`, `Act` (latest), `Avg` and `Max` are
wake-up latencies in microseconds. The averages look fine at about 60 µs, but the worst case is 3.4 ms,
over 50 times the average, in only five seconds. A virtual machine sharing its host CPUs is the worst
environment for this. On a tuned embedded board with PREEMPT_RT, the maximum is typically in the tens
of microseconds; a standard kernel on the same board under load can reach milliseconds. Only your own
measurement on your own hardware counts.

How to measure properly:

- **Run for hours, under load.** Rare long paths only show up eventually. Load the system the way the
  product will be: network traffic, storage I/O, a GPU or display busy, plus synthetic stress such as
  `stress-ng` or `hackbench`.
- **Look at the maximum and the histogram**, not the average. `--histogram=400` prints counts per
  microsecond up to 400 µs, plus overflows; a long tail matters even if it is rare.
- **Note the `/dev/cpu_dma_latency` line**: cyclictest holds that file open with 0 to keep CPUs out of
  deep idle states. If your product does not do the same, measure without it (`--laptop`), or you will
  measure a better system than you ship.
- When the maximum is too high, find out why with the **timerlat** and **osnoise** tracers (the `rtla`
  tool wraps them: `rtla timerlat top`), which attribute latency to interrupts, threads or noise from
  outside the kernel, and **hwlatdetect** for latency caused by hardware and firmware.

## Isolating a CPU for the real-time task

Even with PREEMPT_RT, a CPU shared with everything else has more sources of delay. On a multi-core SoC,
dedicate one CPU to the real-time work. Kernel command line, for a 4-core part keeping CPU 3:

```text
isolcpus=nohz,domain,managed_irq,3 nohz_full=3 rcu_nocbs=3 irqaffinity=0-2
```

| Parameter | Effect |
|---|---|
| `isolcpus=...,3` | The scheduler places no ordinary tasks on CPU 3; `managed_irq` keeps managed interrupts away where possible |
| `nohz_full=3` | Stops the periodic scheduler tick on CPU 3 while only one task runs there |
| `rcu_nocbs=3` | Moves RCU callback processing off CPU 3 |
| `irqaffinity=0-2` | Default affinity of interrupts: CPUs 0–2 |

Then place the real-time task on the isolated CPU and set interrupt priorities deliberately:

```sh
taskset -c 3 chrt -f 80 ./controller               # SCHED_FIFO 80 on CPU 3
ps -eLo pid,cls,rtprio,psr,comm | grep 'irq/'       # interrupt threads, FF 50 by default
chrt -f -p 85 $(pgrep 'irq/.*spi1')                 # the SPI interrupt the loop depends on: above it
echo 3 > /proc/irq/58/smp_affinity_list             # and on the same CPU (58 from /proc/interrupts)
```

The rule for priorities: **the interrupt your task waits for runs above the task; everything else runs
below.** Network and storage interrupt threads stay at 50, below the control loop at 80, so a burst of
traffic waits instead of delaying the loop. Leave priority 99 to the kernel's own per-CPU threads. Some
per-CPU kernel work cannot be moved; measure on the isolated CPU to confirm what remains. Isolation can
also be set up at run time with cgroup v2 cpusets (an `isolated` partition) instead of boot parameters.

The kernel also keeps a little CPU time for normal tasks even when real-time tasks want all of it
(historically 50 ms in every second, set by `sched_rt_runtime_us`). It stops a runaway real-time task
from locking up the machine completely, but it also means a real-time task that never sleeps gets
paused. Design real-time tasks to do their work and sleep every period.

## Writing the real-time application

The kernel can only deliver low latency to an application written for it. This loop compiles and runs
with `gcc -O2 -Wall -Wextra -pthread`:

```c
static void *control_loop(void *arg)
{
	struct timespec next, now;
	long late, worst = 0;
	int i;

	(void)arg;
	clock_gettime(CLOCK_MONOTONIC, &next);
	for (i = 0; i < 5000; i++) {
		timespec_add_ns(&next, PERIOD_NS);	/* absolute deadline: no drift */
		clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL);
		clock_gettime(CLOCK_MONOTONIC, &now);
		late = diff_ns(&now, &next);		/* wake-up latency */
		if (late > worst)
			worst = late;
		/* ... read sensors, compute, write actuators: no malloc, no blocking I/O ... */
	}
	printf("worst wake-up latency: %ld us\n", worst / 1000);
	return NULL;
}
```

```c
	/* Lock current and future pages: no page faults inside the loop. */
	if (mlockall(MCL_CURRENT | MCL_FUTURE))
		perror("mlockall");

	pthread_attr_init(&attr);
	pthread_attr_setinheritsched(&attr, PTHREAD_EXPLICIT_SCHED);	/* else attr is ignored */
	pthread_attr_setschedpolicy(&attr, SCHED_FIFO);
	pthread_attr_setschedparam(&attr, &sp);
	CPU_ZERO(&cpus);
	CPU_SET(3, &cpus);						/* the isolated CPU */
	pthread_attr_setaffinity_np(&attr, sizeof(cpus), &cpus);

	ret = pthread_create(&thread, &attr, control_loop, NULL);
```

On the same virtual machine it reported a worst case of 2271 µs over 5000 cycles, consistent with
cyclictest. The rules it follows:

- **Sleep to an absolute time** with `clock_nanosleep(..., TIMER_ABSTIME, ...)` on `CLOCK_MONOTONIC`.
  A relative sleep adds each cycle's processing time and lateness to the period, so the loop drifts.
- **`mlockall()`** so no page fault (a disk read, in the worst case) happens inside the loop. Prefault
  the stack and any buffers before starting, too.
- **`PTHREAD_EXPLICIT_SCHED`**: without it, the new thread inherits the creator's normal policy and
  silently ignores the attributes, a common mistake.
- **No allocation, blocking I/O or logging in the loop.** Hand data to a lower-priority thread through
  a lock-free queue for logging and networking.
- **Mutexes shared with other threads use priority inheritance**
  (`pthread_mutexattr_setprotocol(&ma, PTHREAD_PRIO_INHERIT)`), so a low-priority holder is boosted.
- Starting `SCHED_FIFO` threads needs `CAP_SYS_NICE` or an `rtprio` limit (for example in
  `/etc/security/limits.conf`, or `LimitRTPRIO=` in a systemd unit).

## When Linux is not enough

PREEMPT_RT gives bounded latency in the tens of microseconds on suitable hardware, but it is still a
large general-purpose kernel, which makes certifying a worst case to safety standards hard. Designs with
hard sub-10 µs deadlines or safety certification often split the work: Linux on the application cores
for networking, UI and logging, and the hard real-time loop on a Cortex-M or Cortex-R core in the same
SoC, running an RTOS or bare-metal code, talking to Linux through shared memory and a mailbox
(remoteproc and RPMsg).

## References

- Linux kernel `Documentation/core-api/real-time/` (PREEMPT_RT differences for kernel code).
- rt-tests, `cyclictest` documentation (git.kernel.org/pub/scm/utils/rt-tests/rt-tests.git).
- Linux kernel `Documentation/admin-guide/kernel-parameters.rst` (`isolcpus`, `nohz_full`, `rcu_nocbs`).
