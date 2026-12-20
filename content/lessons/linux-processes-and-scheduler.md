## The idea

To the Linux kernel, processes and threads are the same thing: a **task**, described by `struct
task_struct` (`include/linux/sched.h`). What differs is what tasks *share*. `clone()` flags choose: share
the address space (`CLONE_VM`), open files (`CLONE_FILES`), signal handlers (`CLONE_SIGHAND`) and so on.

| You call | Kernel does | Shares `mm_struct`? |
|---|---|---|
| `fork()` | `clone()` with no sharing flags; memory copied lazily (copy-on-write) | no |
| `pthread_create()` | `clone(CLONE_VM \| CLONE_FILES \| CLONE_SIGHAND \| CLONE_THREAD \| …)` | yes |
| `kthread_run()` | a kernel thread with no user address space (`mm == NULL`) | borrows the previous task's (`active_mm`) |

The scheduler picks which runnable task runs on each CPU. A **context switch** saves one task's state and
restores another's.

## Why it matters

Driver writers live inside this machinery: which context they run in (process, softirq, hard IRQ),
whether they may sleep, what a `wait_event` costs, why a real-time thread misses deadlines. NVIDIA,
Qualcomm and Arm kernel interviews routinely ask "what happens on a system call?" and "what does a
context switch cost?". They expect an answer that reaches the exception level change and the saved
registers.

## A system call on arm64

The path in v6.17, function by function:

1. User space puts the syscall number in `x8`, arguments in `x0`–`x5`, and executes `svc #0`.
2. The CPU takes a synchronous exception from EL0 to EL1 and jumps to the vector table (`entry.S`), which
   saves the user registers into a `struct pt_regs` on the task's kernel stack.
3. `el0t_64_sync_handler()` decodes the exception class and calls `el0_svc()`
   (`arch/arm64/kernel/entry-common.c`).
4. `do_el0_svc()` → `el0_svc_common()` → `invoke_syscall()` (`arch/arm64/kernel/syscall.c`). That indexes
   `sys_call_table` using `array_index_nospec()`, a Spectre-v1 guard, and stores the return value in
   `regs->regs[0]`.
5. On the way out the kernel checks for pending work (signals, a reschedule request via
   `TIF_NEED_RESCHED`), restores the registers and executes `eret` back to EL0.

A trivial system call measured on this course's x86-64 VM cost **about 70 ns** (`syscall(SYS_getppid)` in a
loop). Mitigations such as KPTI and branch-predictor flushing can multiply that on affected cores. That is
why `clock_gettime()` uses the **vDSO**: a kernel-provided page of user-space code that reads the time
without entering the kernel at all.

## The context switch

`__schedule()` (`kernel/sched/core.c`) picks the next task and calls `context_switch()`, which:

1. Switches the address space with `switch_mm_irqs_off()`: on arm64 that loads `TTBR0_EL1` with the new
   page tables and an **ASID**, so TLB entries of different processes can coexist without a flush.
   Switching between threads of one process skips this step.
2. Calls `switch_to()` → `__switch_to()` (`arch/arm64/kernel/process.c`), which handles FP/SIMD state,
   thread-local storage (`TPIDR_EL0`) and other per-thread registers, then calls `cpu_switch_to()` in
   `entry.S`:

```text
SYM_FUNC_START(cpu_switch_to)
	save_and_disable_daif x11
	mov	x10, #THREAD_CPU_CONTEXT
	add	x8, x0, x10
	mov	x9, sp
	stp	x19, x20, [x8], #16		// store callee-saved registers
	...
	stp	x29, x9, [x8], #16
	str	lr, [x8]
	add	x8, x1, x10
	ldp	x19, x20, [x8], #16		// restore callee-saved registers
	...
	mov	sp, x9
	msr	sp_el0, x1
```

Only the **callee-saved** registers (x19–x29), the stack pointer and the link register are switched here.
Everything else was saved at exception entry or by the C calling convention. `sp_el0` holds the
`current` task pointer while in the kernel.

The direct cost is small. The indirect cost is large: cold caches, TLB entries for the new process, and
branch predictor state. Two processes pinned to one CPU, bouncing a byte through pipes, measured **about
0.9 µs per switch** including the pipe system calls. The measurement code:

```c
/* Two processes pinned to one CPU bounce a byte through two pipes:
 * every round trip forces two context switches. */
double switch_cost_ns(int rounds) {
    int ab[2], ba[2];
    char c = 0;
    if (pipe(ab) || pipe(ba)) return -1;
    pid_t child = fork();
    if (child == 0) {                          /* child: echo every byte back */
        for (int i = 0; i < rounds; i++) {
            if (read(ab[0], &c, 1) != 1 || write(ba[1], &c, 1) != 1) _exit(1);
        }
        _exit(0);
    }
    double t0 = now();
    for (int i = 0; i < rounds; i++) {
        if (write(ab[1], &c, 1) != 1 || read(ba[0], &c, 1) != 1) return -1;
    }
    double t1 = now();
    waitpid(child, NULL, 0);
    return (t1 - t0) / rounds / 2 * 1e9;       /* per switch (includes pipe syscalls) */
}
```

## Scheduling classes

Each CPU has a runqueue with one sub-queue per class, checked in priority order:

| Class | Policies | Behaviour |
|---|---|---|
| stop | (internal) | migration and CPU hotplug work; preempts everything |
| deadline | `SCHED_DEADLINE` | EDF with constant-bandwidth servers: you declare runtime, deadline and period; admission control refuses overload |
| real-time | `SCHED_FIFO`, `SCHED_RR` | fixed priorities 1–99; FIFO runs until it blocks or yields, RR adds a time slice |
| fair | `SCHED_NORMAL`, `SCHED_BATCH`, `SCHED_IDLE` | proportional share by nice-derived weight |
| idle | (the idle task) | runs when nothing else can |

Since Linux 6.6 the fair class uses **EEVDF** (Earliest Eligible Virtual Deadline First), replacing CFS's
pick-the-smallest-vruntime rule. Each task accumulates **virtual runtime** scaled by its weight. A task is
**eligible** if it has received no more than its fair share. Its *lag*, the service it was owed minus the
service it got, is ≥ 0. That is `vruntime_eligible()` in `kernel/sched/fair.c`. Among eligible tasks,
`pick_eevdf()` chooses the one with the earliest *virtual deadline* (eligible time + requested slice ÷
weight). Short slices give latency-sensitive tasks earlier deadlines without giving them more total CPU.
Since 6.12, **sched_ext** lets BPF programs implement scheduling policies, and **PREEMPT_RT** is in
mainline.

Other machinery: per-CPU runqueues with **load balancing** across scheduling domains (cores, clusters,
NUMA nodes), and on big.LITTLE systems **Energy Aware Scheduling**, which places tasks using an energy
model of each CPU type.

## Preemption and wake-ups

- A wake-up (`try_to_wake_up()`) puts the task on a runqueue and may set `TIF_NEED_RESCHED` on the target
  CPU.
- The switch happens at the next **preemption point**: return from interrupt or system call, or
  `preempt_enable()` reaching zero. With `CONFIG_PREEMPT` or `PREEMPT_RT` that includes most kernel code.
  With `PREEMPT_NONE` it is only explicit scheduling points.
- Real-time latency is therefore wake-up path + longest non-preemptible section + switch cost. That is
  exactly what `cyclictest` measures (see *Real-Time Linux*).

## Debug this

*A 1 kHz control thread runs at `SCHED_FIFO` priority 80 on a quad-core Arm board. It occasionally
overruns by 3–4 ms. `cyclictest` on an idle system shows a maximum latency of 60 µs. The overruns line up
with a log-rotation cron job.*

Diagnosis to check, in order. (1) Is the thread migrating? Without affinity it can be pushed to a CPU
busy with interrupt threads; pin it and consider `isolcpus`/`nohz_full`. (2) Is it blocking? A
`printf` to a file, a page fault on first touch of a buffer, or a mutex shared with a lower-priority
logger will block it for milliseconds. Log rotation increases I/O and page cache pressure. Use
`mlockall(MCL_CURRENT | MCL_FUTURE)`, pre-fault buffers, use a lock-free queue to a logger thread, and
use priority-inheritance mutexes. (3) Trace it with `trace-cmd record -e sched_switch -e sched_wakeup`
to see exactly what ran instead.

## Interview answer

> **"Walk me through a system call."**
> "On arm64, user space puts the number in x8 and the arguments in x0 to x5 and executes `svc`. That traps
> from EL0 to EL1 through the vector table, which saves the user registers in a pt_regs frame on the kernel
> stack. `el0_svc` and `invoke_syscall` look up `sys_call_table`, with an `array_index_nospec` guard
> against Spectre, and call the handler. On return the kernel checks pending work such as signals and
> need-resched, so a system call return is a common preemption point, then restores registers and erets.
> The bare cost is tens of nanoseconds, more with mitigations. That's why the vDSO exists for the time.
> If the call blocks, the task sleeps on a wait queue and `__schedule` switches to another task, which
> means switching the address space with an ASID and the callee-saved registers in `cpu_switch_to`."

## References

- Linux v6.17: `arch/arm64/kernel/entry-common.c`, `arch/arm64/kernel/syscall.c`,
  `arch/arm64/kernel/entry.S` (`cpu_switch_to`), `arch/arm64/kernel/process.c`, `kernel/sched/core.c`,
  `kernel/sched/fair.c`, `kernel/sched/deadline.c`.
- Kernel docs: `Documentation/scheduler/sched-eevdf.rst`, `Documentation/scheduler/sched-deadline.rst`.
- I. Stoica and H. Abdel-Wahab, "Earliest Eligible Virtual Deadline First: A Flexible and Accurate
  Mechanism for Proportional Share Resource Allocation" (1995), the algorithm EEVDF implements.
- R. Love, *Linux Kernel Development*, 3rd ed. (process model; pre-EEVDF scheduler).
