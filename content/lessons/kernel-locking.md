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

## RCU for read-mostly data

**Read-Copy-Update** makes readers nearly free: they take no lock and never block writers.

```c
rcu_read_lock();
cfg = rcu_dereference(dev->cfg);
use(cfg->threshold);
rcu_read_unlock();
```

```c
new = kmalloc(sizeof(*new), GFP_KERNEL);
*new = *old;                       /* copy */
new->threshold = 42;               /* update the copy */
rcu_assign_pointer(dev->cfg, new); /* publish */
synchronize_rcu();                 /* wait until every reader that might see old is done */
kfree(old);
```

Writers still need to serialise among themselves (with a mutex or spinlock). RCU suits routing tables,
configuration and lists that are read constantly and changed rarely.

## Avoiding deadlocks, with lockdep's help

- **Lock ordering**: if code ever holds A then takes B, no code may hold B then take A. Document the order.
- Don't call unknown callbacks while holding a lock.
- Keep critical sections short and free of sleeping calls under spinlocks.

Enable **lockdep** (`CONFIG_PROVE_LOCKING`) on development kernels. It records every lock order that
actually happens and reports a *possible* deadlock the first time two paths disagree, even if the
deadlock never triggered. It also catches taking a non-irq-safe lock in an interrupt handler. Pair it with
`CONFIG_DEBUG_ATOMIC_SLEEP` to catch sleeping under a spinlock.

## References

- Linux kernel `Documentation/kernel-hacking/locking.rst`, *Unreliable Guide To Locking*.
- Linux kernel `Documentation/locking/lockdep-design.rst` and `Documentation/locking/mutex-design.rst`.
- Linux kernel `Documentation/RCU/whatisRCU.rst`.
