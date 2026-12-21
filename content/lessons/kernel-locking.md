## The question to ask first

Before choosing a lock, ask **who touches this data, and from which context?** The answer picks the
primitive:

| Data is shared between… | Use |
|---|---|
| Process-context code only (syscalls, workqueues, threaded IRQs) and the critical section may sleep | `mutex` |
| Any code where the critical section is short and must not sleep | `spinlock_t` |
| …and one side is a hard-IRQ handler | `spin_lock_irqsave` on the process side |
| Read-mostly data, readers must be very cheap | RCU |
| A single counter or flag | `atomic_t` / `refcount_t` / bit operations |

## Mutexes

```c
static DEFINE_MUTEX(cfg_lock);

mutex_lock(&cfg_lock);
/* may sleep in here: I²C transfer, kmalloc(GFP_KERNEL), copy_from_user */
mutex_unlock(&cfg_lock);
```

A task that can't get the mutex sleeps, so other work runs. Mutexes have an owner: only the task that
locked it may unlock it. Never take one in interrupt or softirq context. Use
`mutex_lock_interruptible` in paths user space waits on, so a signal can abort the wait.

## Spinlocks and interrupts

A spinlock busy-waits and disables preemption, so the critical section **must not sleep** and should be
short. The classic deadlock:

1. A syscall on CPU0 takes `dev->lock` with plain `spin_lock`.
2. The device's interrupt arrives **on the same CPU**, and the handler also tries `spin_lock(&dev->lock)`.
3. The handler spins forever: the lock holder can't run until the handler returns.

The fix is to disable local interrupts while holding the lock in process context:

```c
/* process context */
unsigned long flags;
spin_lock_irqsave(&dev->lock, flags);
dev->pending |= new_bits;
spin_unlock_irqrestore(&dev->lock, flags);

/* hard-IRQ handler: interrupts are already off on this CPU */
spin_lock(&dev->lock);
bits = dev->pending;
dev->pending = 0;
spin_unlock(&dev->lock);
```

`irqsave` saves and restores the previous interrupt state, so it is safe even if the caller already had
interrupts disabled. `spin_lock_bh` is the equivalent for data shared with softirqs and tasklets.

On a uniprocessor kernel spinlocks compile down to preemption control. With **PREEMPT_RT**, most
`spinlock_t`s become sleeping locks (use `raw_spinlock_t` only for the few truly atomic paths). That is
one more reason to keep critical sections tiny.

## Two locks in one driver

Real drivers usually need both kinds, each protecting different data. A sensor driver keeps its
configuration under a mutex, because updating it means a bus transfer that sleeps, and its interrupt
event bits under a spinlock, because the hard-IRQ handler touches them. Built as a module against the
6.17 kernel headers, with no warnings:

```c
struct sensor {
	struct mutex cfg_lock;		/* process context only: may sleep while held */
	u32 threshold;

	spinlock_t ev_lock;		/* shared with the hard-IRQ handler */
	u32 pending;			/* event bits set by the IRQ, consumed by read() */
};

static irqreturn_t sensor_irq(int irq, void *data)
{
	struct sensor *s = data;

	spin_lock(&s->ev_lock);		/* hard IRQ: local interrupts are already off */
	s->pending |= BIT(0);
	spin_unlock(&s->ev_lock);
	return IRQ_HANDLED;
}

static u32 sensor_take_events(struct sensor *s)
{
	u32 ev;

	guard(spinlock_irqsave)(&s->ev_lock);	/* released on every return path */
	ev = s->pending;
	s->pending = 0;
	return ev;
}

static int sensor_set_threshold(struct sensor *s, u32 t)
{
	guard(mutex)(&s->cfg_lock);
	s->threshold = t;		/* an I2C write to the device could go here: sleeping is fine */
	return 0;
}
```

`guard()` (from `<linux/cleanup.h>`, kernel 6.5 and later) releases the lock when the variable goes
out of scope, so an early `return` cannot leak it. The rule that makes this design safe: **never sleep
while holding `ev_lock`, and never take `cfg_lock` from the IRQ handler.** Name every lock after the
data it protects, and write that data's owner next to the field, as in the struct above.

## RCU for read-mostly data

When readers vastly outnumber writers, **Read-Copy-Update** lets readers take no lock at all: a
writer publishes a new copy with `rcu_assign_pointer()` and frees the old one only after a grace
period. Writers still serialise among themselves with a mutex or spinlock. The primitives, grace
periods, RCU lists and the common bugs are in
[RCU in Depth: Grace Periods, Lists and Pitfalls](/lessons/rcu-in-depth#updating-a-single-pointer).

## Avoiding deadlocks, with lockdep's help

- **Lock ordering**: if code ever holds A then takes B, no code may hold B then take A. Document the order.
- Don't call unknown callbacks while holding a lock.
- Keep critical sections short and free of sleeping calls under spinlocks.

Enable **lockdep** (`CONFIG_PROVE_LOCKING`) on development kernels. It records every lock order that
actually happens and reports a *possible* deadlock the first time two paths disagree, even if the
deadlock never triggered. It also catches taking a non-irq-safe lock in an interrupt handler. Pair it with
`CONFIG_DEBUG_ATOMIC_SLEEP` to catch sleeping under a spinlock.

### Reading a lockdep report

Suppose `sensor_read()` takes `io_lock` and then `cfg_lock`, while the sysfs store handler takes
`cfg_lock` and then `io_lock`. The first time both orders have been seen, lockdep prints (excerpt;
the format is from `kernel/locking/lockdep.c`):

```text
======================================================
WARNING: possible circular locking dependency detected
------------------------------------------------------
cat/412 is trying to acquire lock:
 (&s->cfg_lock){+.+.}-{n:n}, at: sensor_read+0x2c/0x90 [sensor]

but task is already holding lock:
 (&s->io_lock){+.+.}-{n:n}, at: sensor_read+0x18/0x90 [sensor]

which lock already depends on the new lock.

the existing dependency chain (in reverse order) is:
 ...  (the stack where cfg_lock -> io_lock was first recorded: the sysfs store path)

 Possible unsafe locking scenario:

       CPU0                    CPU1
       ----                    ----
  lock(&s->io_lock);
                               lock(&s->cfg_lock);
                               lock(&s->io_lock);
  lock(&s->cfg_lock);

 *** DEADLOCK ***
```

Read it in three steps. The first two locks named are the order being attempted now (holding
`io_lock`, wanting `cfg_lock`). The dependency chain shows where the opposite order was recorded, with a
stack trace. The scenario table is the interleaving that would hang two CPUs. The fix is always to
pick one order, document it, and change the path that breaks it, not to silence lockdep. The braces
after each lock name encode its interrupt-usage state and wait type (the numbers depend on the kernel
configuration); they matter for the "inconsistent lock state" reports, not for this one.

## Debug this

> On a quad-core board, a driver's `read()` occasionally never returns. `top` shows nothing busy. After
> a minute, the kernel prints `INFO: task cat:412 blocked for more than 120 seconds`.

1. **Blocked, not spinning, means a sleeping lock.** A spinlock deadlock burns a CPU at 100 % and
   eventually triggers the soft-lockup detector; a task stuck in `D` state with an idle CPU is
   waiting on a mutex, a completion or I/O.
2. **Get the stacks.** The hung-task message includes the blocked task's stack. `echo w >
   /proc/sysrq-trigger` dumps every blocked task. Here two tasks are blocked: `cat` in `mutex_lock()`
   inside `sensor_read()`, and a sysfs writer in `mutex_lock()` inside `threshold_store()`.
3. **Match the holders.** Each holds the lock the other wants: an AB-BA inversion between `io_lock` and
   `cfg_lock`. On a debug kernel with `CONFIG_PROVE_LOCKING`, lockdep would have reported it on the
   first run, without needing the unlucky timing.
4. **Fix the order** (take `cfg_lock` before `io_lock` everywhere), document it at the struct
   definition, and run the driver's tests on a lockdep kernel in CI so the next inversion is a test
   failure, not a field hang.

## Interview answer

> **"How do you choose between a mutex, a spinlock and RCU in a Linux driver?"**
>
> I start from who touches the data and from which context. If every user is in process context and
> the critical section may sleep, for example a bus transfer, I use a mutex. If a hard-IRQ handler
> shares the data, I use a spinlock, with `spin_lock_irqsave` on the process side, so the interrupt
> cannot arrive on the same CPU while the lock is held, and I keep the section short and free of
> sleeping calls. For read-mostly data such as configuration or lookup tables, RCU gives lock-free
> readers. For a single counter, atomics or `refcount_t`. Then I fix a lock order, use `guard()` so error
> paths unlock, and develop on a kernel with lockdep and `DEBUG_ATOMIC_SLEEP` enabled.


## References

- Linux kernel `Documentation/kernel-hacking/locking.rst`, *Unreliable Guide To Locking*.
- Linux kernel `Documentation/locking/lockdep-design.rst` and `Documentation/locking/mutex-design.rst`.
- Linux kernel `Documentation/RCU/whatisRCU.rst`.