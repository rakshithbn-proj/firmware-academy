## The idea

**Read-Copy-Update (RCU)** splits a shared update into two halves. First the writer **publishes** a new
version: readers who start afterwards see it. Then the writer **waits** until every reader that could
still hold the old version has finished, and only then frees it. Readers take no lock, write no shared
cache line and never wait, so read-mostly kernel data (routing tables, device lists, configuration,
the dcache, module lists) scales to hundreds of CPUs. The price is paid by writers, and by programmers
who must follow RCU's rules exactly.

**Background:** the basic read and update pattern is introduced in [Spinlocks, Mutexes and RCU](/lessons/kernel-locking#rcu-for-read-mostly-data). The memory-ordering side (why publication needs release semantics on Arm) is in [Cache Coherence, MESI and Memory Barriers](/lessons/coherence-and-barriers). This lesson covers what happens underneath, how to use RCU lists, and how RCU bugs show up.

## Why it matters

RCU is everywhere in the kernel paths driver writers touch: device and netdev lookups, `struct file`
tables, notifier chains and DMA fences. Misusing it does not deadlock: it causes use-after-free on a
weakly ordered SoC once a month, or a stall warning under load. Linux roles at Qualcomm, NVIDIA, Intel
and Arm regularly ask candidates to explain grace periods and to spot an RCU bug in a code snippet.

## Three primitives

| Role | API | What it guarantees |
|---|---|---|
| **Publish** | `rcu_assign_pointer(p, v)` | a store with release semantics: the object's initialisation is visible before the pointer is |
| **Subscribe** | `rcu_dereference(p)` inside `rcu_read_lock()` … `rcu_read_unlock()` | a single load whose dependent loads see the initialised object; also tells lockdep and sparse what is going on |
| **Wait** | `synchronize_rcu()` (blocks), `call_rcu(head, fn)` / `kfree_rcu(p, field)` (asynchronous) | the wait, or the callback, runs only after every reader that began before it has finished |

The reader side really is close to free. With preemptible RCU (`CONFIG_PREEMPT_RCU`, used by
preemptible and `PREEMPT_DYNAMIC` kernels), `rcu_read_lock()` increments a per-task nesting counter.
On non-preemptible kernels it only disables preemption. Neither writes shared memory.

## Grace periods and quiescent states

A **grace period** is any interval in which every CPU (and every preempted reader task) has passed
through a **quiescent state**: a point where it cannot be inside an RCU read-side critical section.
For classic RCU, quiescent states are a context switch, running in user space, and being idle. A
grace period is defined only by readers that *started before it*: readers that start during the grace
period can only find the new version, so they do not extend it.

```text
time ──────────────────────────────────────────────────────────────►
CPU0   [reader A: sees old]                [reader C: sees new]
CPU1          [reader B: sees old]   ctx-switch
writer   rcu_assign_pointer(new) ──┬── grace period ───────────┬── kfree(old)
                                   (waits for A and B)          (C never saw old)
```

How the kernel detects the end (Tree RCU, `kernel/rcu/tree.c`):

- A grace-period kthread (`rcu_preempt` or `rcu_sched` in `ps`) starts a grace period when callbacks
  are waiting.
- Each CPU notices quiescent states locally, from the scheduler tick, context switches and idle entry,
  and reports them up a tree of `rcu_node` structures. The tree keeps the reporting cost from growing
  with the CPU count.
- With preemptible RCU, a reader preempted inside its critical section is put on its `rcu_node`'s
  blocked-tasks list. The grace period also waits for those tasks to call `rcu_read_unlock()`.
- When the root sees every CPU and blocked task report, the grace period ends and callbacks become
  ready. They run in softirq context, or in `rcuo` kthreads on CPUs configured with `rcu_nocbs=`, which
  is useful for isolating real-time cores.

A normal grace period takes milliseconds. `synchronize_rcu_expedited()` forces one in tens of
microseconds by sending IPIs to every CPU, which disturbs the whole system: avoid it on real-time
systems and in loops.

Since Linux 4.20 the old `-bh` and `-sched` RCU flavours are consolidated. A `synchronize_rcu()` also
waits for regions protected by `rcu_read_lock_bh()`, `rcu_read_lock_sched()`, `local_bh_disable()` or
`preempt_disable()`.

## Updating a single pointer

Compile-checked as a module against the 6.17 headers:

```c
struct cfg {
	u32 rate_hz;
	u32 mode;
};
static struct cfg __rcu *active_cfg;
static DEFINE_MUTEX(cfg_mutex);

static u32 cfg_rate(void)
{
	u32 rate;

	rcu_read_lock();
	rate = rcu_dereference(active_cfg)->rate_hz;
	rcu_read_unlock();
	return rate;
}

static int cfg_set_rate(u32 rate)
{
	struct cfg *old, *new = kmalloc(sizeof(*new), GFP_KERNEL);

	if (!new)
		return -ENOMEM;
	mutex_lock(&cfg_mutex);
	old = rcu_dereference_protected(active_cfg, lockdep_is_held(&cfg_mutex));
	*new = *old;
	new->rate_hz = rate;
	rcu_assign_pointer(active_cfg, new);
	mutex_unlock(&cfg_mutex);
	synchronize_rcu();                   /* sleeps: process context only */
	kfree(old);
	return 0;
}
```

Points to notice:

- The **`__rcu`** annotation lets sparse (`make C=1`) flag any plain access to the pointer.
- Writers still serialise among themselves. RCU only protects readers from writers.
- **`rcu_dereference_protected()`** is the writer-side accessor. Its lockdep condition documents, and
  checks, *why* no reader lock is needed.
- `synchronize_rcu()` sleeps for a whole grace period. In a path that cannot sleep, or that runs
  often, use `kfree_rcu()` or `call_rcu()` instead.

## RCU-protected lists

The `_rcu` list primitives order their pointer updates so that a concurrent reader always sees a
well-formed list. `list_del_rcu()` deliberately leaves the removed entry's `next` pointer intact, so a
reader standing on that entry can keep walking:

```c
struct sensor {
	int id;
	u32 threshold;
	refcount_t ref;
	struct list_head node;
	struct rcu_head rcu;
};

static LIST_HEAD(sensors);
static DEFINE_SPINLOCK(sensors_lock);    /* serialises writers only */

/* Reader: no lock taken; may run on every CPU at once, also from softirq. */
static bool sensor_over_threshold(int id, u32 value)
{
	struct sensor *s;
	bool over = false;

	rcu_read_lock();
	list_for_each_entry_rcu(s, &sensors, node) {
		if (s->id == id) {
			over = value > READ_ONCE(s->threshold);
			break;
		}
	}
	rcu_read_unlock();
	return over;
}

/* Reader that needs the object after the critical section: take a reference inside it. */
static struct sensor *sensor_get(int id)
{
	struct sensor *s;

	rcu_read_lock();
	list_for_each_entry_rcu(s, &sensors, node) {
		if (s->id == id && refcount_inc_not_zero(&s->ref)) {
			rcu_read_unlock();
			return s;
		}
	}
	rcu_read_unlock();
	return NULL;
}

static void sensor_put(struct sensor *s)
{
	if (refcount_dec_and_test(&s->ref))
		kfree_rcu(s, rcu);           /* free after a grace period, never immediately */
}

/* Writers: initialise fully, then publish. */
static int sensor_add(int id, u32 threshold)
{
	struct sensor *s = kzalloc(sizeof(*s), GFP_KERNEL);

	if (!s)
		return -ENOMEM;
	s->id = id;
	s->threshold = threshold;
	refcount_set(&s->ref, 1);        /* the list's reference */
	spin_lock(&sensors_lock);
	list_add_tail_rcu(&s->node, &sensors);   /* contains rcu_assign_pointer() */
	spin_unlock(&sensors_lock);
	return 0;
}

static void sensor_remove(int id)
{
	struct sensor *s, *victim = NULL;

	spin_lock(&sensors_lock);
	list_for_each_entry(s, &sensors, node) {          /* lock held: plain iteration is fine */
		if (s->id == id) {
			list_del_rcu(&s->node);  /* readers already inside may still walk through it */
			victim = s;
			break;
		}
	}
	spin_unlock(&sensors_lock);
	if (victim)
		sensor_put(victim);          /* drop the list's reference */
}
```

The **reference count is what lets a pointer leave the read-side critical section.** Without it,
`sensor_get()` would return a pointer that a concurrent `sensor_remove()` may free one grace period
later. `refcount_inc_not_zero()` refuses objects whose last reference is already gone. Those objects
are still safe to *look at* inside the critical section, because their memory is freed only after
the grace period.

`READ_ONCE(s->threshold)` is there because the threshold may be changed in place. For a field that
never changes after publication, a plain read is enough.

`hlist_*_rcu` variants exist for hash buckets. `list_for_each_entry_rcu()` takes an optional lockdep
condition, for lists that are also walked under the writer lock.

## Sleeping readers: SRCU

A normal RCU reader must not block. If a reader genuinely needs to sleep (waiting on hardware or
taking a mutex), use **Sleepable RCU** with its own domain, so a slow reader only delays updates of
that domain:

```c
DEFINE_STATIC_SRCU(fw_srcu);
static struct cfg __rcu *fw_image;

static int fw_use(void)
{
	struct cfg *img;
	int idx, ret = 0;

	idx = srcu_read_lock(&fw_srcu);
	img = srcu_dereference(fw_image, &fw_srcu);
	if (img)
		msleep(1);                   /* sleeping is allowed in an SRCU reader */
	srcu_read_unlock(&fw_srcu, idx);
	return ret;
}
```

The updater uses `synchronize_srcu(&fw_srcu)` or `call_srcu()`. SRCU readers are more expensive than
RCU readers: they update per-CPU counters, which still avoids shared cache lines. Use SRCU only where
sleeping is unavoidable. **Tasks RCU** is a third variant, used by tracing and BPF trampolines: it waits
for every task to pass a voluntary context switch, so code can be freed that a task might have been
preempted inside.

## Module unload and callbacks

`kfree_rcu()` and `call_rcu()` return at once. The free or callback runs later, possibly after the
module that queued it has been unloaded. If the callback function lives in the module's text, that is
a crash. **Call `rcu_barrier()` in the module's exit path**: it waits for all callbacks that are already
queued to run. `synchronize_rcu()` is not enough, because it waits for readers, not for callbacks.

## Recognising RCU bugs

Turn on `CONFIG_PROVE_RCU` (enabled with `CONFIG_PROVE_LOCKING`) together with KASAN on development
kernels.

| Bug | How it shows up |
|---|---|
| `rcu_dereference()` outside any read-side section or lock | lockdep splat: `WARNING: suspicious RCU usage`, naming the file and line of the `rcu_dereference_check()` |
| Sleeping inside `rcu_read_lock()` | preemptible RCU: `Voluntary context switch within RCU read-side critical section!`; non-preemptible: `BUG: sleeping function called from invalid context` |
| Using the pointer after `rcu_read_unlock()` | KASAN use-after-free, intermittent, often only under concurrent removal |
| Freeing without a grace period (`kfree()` right after `list_del_rcu()`) | same as above; also corrupted list walks |
| Plain store instead of `rcu_assign_pointer()` | readers on Arm or POWER see uninitialised fields; sparse warns about `__rcu` address-space mismatch |
| Calling `rcu_dereference()` twice in one reader | the two loads can return different versions; read the pointer once into a local |
| Reader runs too long, or a CPU spins with interrupts off | `rcu: INFO: rcu_preempt detected stalls on CPUs/tasks`, with a stack trace per stalled CPU (timeout `CONFIG_RCU_CPU_STALL_TIMEOUT`: 21 s upstream, distributions often use 60) |
| Missing `rcu_barrier()` on module exit | oops in a callback address with no symbol, after `rmmod` |

A stall warning is a symptom, not an RCU bug: it means a CPU did not pass a quiescent state. The usual
culprits are an infinite loop in a kernel thread without `cond_resched()`, a long section with
interrupts disabled, or a real-time task starving the CPU. Read the stack trace of the CPU the warning
names.

## Debug this

*A driver keeps per-channel state in an RCU list. Under a stress test that opens and closes channels,
KASAN reports a use-after-free in `chan_xmit()` once every few hours. The lookup is:*
`rcu_read_lock(); c = find_chan(id); rcu_read_unlock(); return c;` *and `chan_xmit()` then uses `c`.
Removal does `list_del_rcu()` then `kfree_rcu()`.*

Diagnosis: the pointer escapes the read-side critical section. Once `rcu_read_unlock()` runs, nothing
holds back the grace period, so a concurrent close can complete it and the object is freed while
`chan_xmit()` uses it. The removal side is correct. Fix it the way `sensor_get()` does: take a
reference with `refcount_inc_not_zero()` inside the critical section, drop it with a put that frees
via `kfree_rcu()`. Alternatively, do all the work inside the critical section if it never sleeps.
Confirm by adding a delay (`mdelay`) after `rcu_read_unlock()` in a debug build: KASAN fires within
seconds.

## Interview answer

> **"How does RCU work, and what is a grace period?"**
> "RCU lets readers access shared data with no locks or shared writes. A writer copies the object,
> updates the copy and publishes it with rcu_assign_pointer, which has release semantics so the
> contents are visible before the pointer. Readers use rcu_read_lock and rcu_dereference. The writer
> then waits for a grace period, a period in which every CPU has passed through a quiescent state such
> as a context switch, idle or user mode. With preemptible RCU it also waits for any preempted readers.
> Any reader that could have seen the old version has then finished, so the old version can be freed,
> with synchronize_rcu if I can sleep or kfree_rcu or call_rcu if not. The rules I check in review:
> readers must not sleep (use SRCU if they must), the pointer must not escape the critical section
> without a reference count, writers still need their own lock, and modules call rcu_barrier before
> unloading. PROVE_RCU and KASAN find most violations."

## References

- Linux kernel `Documentation/RCU/whatisRCU.rst`, `checklist.rst`, `listRCU.rst`, `lockdep.rst` and
  `stallwarn.rst` (v6.17).
- Linux kernel `include/linux/rcupdate.h`, `include/linux/rculist.h`, `include/linux/srcu.h`,
  `kernel/rcu/tree.c` and `kernel/rcu/tree_plugin.h` (v6.17).
- P. E. McKenney, *Is Parallel Programming Hard, And, If So, What Can You Do About It?*, chapter
  "Deferred Processing" (RCU).
- P. E. McKenney and J. Walpole, "What is RCU, Fundamentally?", LWN.net, December 2007.
