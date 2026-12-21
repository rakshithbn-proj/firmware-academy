## Doing things later

Drivers constantly need to do something later: time out a command that got no answer, sample a sensor
every millisecond, finish an interrupt's work somewhere it can sleep, poll a status register once a
second. The kernel offers several mechanisms, and the right choice depends on two questions: **how
precise** must the timing be, and **may the work sleep**?

| Mechanism | Resolution | Runs in | May sleep? | Typical use |
|---|---|---|---|---|
| `timer_list` | Jiffies (1–10 ms, set by `HZ`) | Softirq | No | Timeouts, coarse periodic checks |
| `hrtimer` | Nanoseconds (hardware-limited) | Hard IRQ by default | No | Precise periodic sampling, short delays |
| Work item (`work_struct`) | As soon as a worker runs it | Process context (kworker) | Yes | Bottom halves, anything that sleeps |
| Delayed work | Jiffies delay, then a work item | Process context | Yes | Periodic housekeeping that sleeps |
| Kernel thread | Whatever it implements | Its own process context | Yes | Long-running loops with their own state |

All the examples below come from one module that compiles against a 6.17 kernel. Several timer
functions were renamed in recent releases; the old names are noted in comments because you will meet
them in older drivers.

The driver's state:

```c
struct acme {
	struct timer_list watchdog;     /* coarse timeout, jiffies resolution */
	struct hrtimer sampler;         /* precise periodic tick */
	ktime_t period;
	struct work_struct irq_work;    /* runs in process context, may sleep */
	struct delayed_work poll_work;  /* periodic housekeeping */
	struct workqueue_struct *wq;
	struct task_struct *thread;
	wait_queue_head_t thread_wq;
	bool thread_has_work;
	unsigned long samples;
};
```

## timer_list: coarse timeouts

A `timer_list` fires once, in softirq context, after a delay measured in **jiffies**, the kernel's
scheduler tick (`HZ` per second, often 100, 250 or 1000). Its precision is a tick at best. That is
perfect for timeouts, where "about 500 ms" is what you mean:

```c
static void acme_watchdog_fn(struct timer_list *t)
{
	struct acme *a = timer_container_of(a, t, watchdog);    /* from_timer() before 6.16 */

	pr_warn("acme: device did not answer, resetting\n");
	queue_work(a->wq, &a->irq_work);         /* timer callbacks run in softirq: may not sleep */
}

static void acme_command_sent(struct acme *a)
{
	mod_timer(&a->watchdog, jiffies + msecs_to_jiffies(500));   /* (re)arm */
}

static void acme_reply_received(struct acme *a)
{
	timer_delete(&a->watchdog);              /* del_timer() before 6.15 */
}
```

- `timer_setup()` binds the callback once; `mod_timer()` arms or re-arms it. Re-arming on each command
  is the idiom for a watchdog-style timeout.
- `timer_container_of()` recovers the driver structure from the embedded timer.
- The callback runs in softirq context: no sleeping, no mutexes, no `GFP_KERNEL`. When the timeout needs
  real work (resetting a device over I²C, for example), the callback queues a work item and returns.
- Use `msecs_to_jiffies()` rather than computing with `HZ` by hand, so the code is right for every
  kernel configuration.

## hrtimer: precise periodic events

High-resolution timers are programmed in nanoseconds on a clock (`CLOCK_MONOTONIC` for intervals) and
fire as close to the requested time as the hardware timer allows:

```c
static enum hrtimer_restart acme_sample_fn(struct hrtimer *t)
{
	struct acme *a = container_of(t, struct acme, sampler);

	a->samples++;                            /* hard-IRQ context by default: keep it tiny */
	hrtimer_forward_now(t, a->period);       /* next expiry, without drift */
	return HRTIMER_RESTART;
}
```

`hrtimer_forward_now()` advances the expiry by whole periods from the *previous* expiry rather than from
"now", so small delays in running the callback never accumulate into drift. The callback runs in hard
interrupt context by default, so keep it to a few instructions: record the sample, wake a reader,
return. A 1 kHz hrtimer that does heavy work steals a large share of a CPU.

## Workqueues: work that may sleep

A **work item** is a function the kernel runs later in process context, on a pool of kernel worker
threads (`kworker/...`). It may sleep, take mutexes, allocate with `GFP_KERNEL` and talk to I²C
devices, which makes it the standard place for work deferred from interrupt handlers and timers.

```c
static void acme_irq_work_fn(struct work_struct *work)
{
	struct acme *a = container_of(work, struct acme, irq_work);

	msleep(10);                              /* sleeping is fine here */
	pr_info("acme: handled deferred work, %lu samples\n", a->samples);
}

static void acme_poll_fn(struct work_struct *work)
{
	struct acme *a = container_of(to_delayed_work(work), struct acme, poll_work);

	/* read a temperature, check a link... */
	queue_delayed_work(a->wq, &a->poll_work, HZ);           /* run again in 1 s */
}
```

Choosing where to queue:

- The **system workqueues** (`schedule_work()`, `schedule_delayed_work()`) are fine for short, occasional
  items.
- **Allocate your own** with `alloc_workqueue()` when items can take long or block (so they do not hold
  up everyone else's), when you need ordering (`alloc_ordered_workqueue()` runs one item at a time, in
  order), or when the work is needed to free memory (`WQ_MEM_RECLAIM`, which guarantees a rescuer thread
  under memory pressure).
- `WQ_UNBOUND` lets the scheduler run items on any CPU instead of the one that queued them, which suits
  long items that do not benefit from cache locality.

Queuing an item that is already pending does nothing, so a burst of interrupts produces one run, not
many. Design the work function to process everything that is waiting, not exactly one event.

For deferring the second half of an interrupt specifically, a threaded IRQ (`request_threaded_irq()`) is
usually simpler than a top half plus work item; the interrupt handling lesson covers that choice.

## Kernel threads

When a job is a long-running loop with its own state (a state machine that talks to a device, say),
a dedicated kernel thread can be clearer than a chain of work items:

```c
static int acme_thread_fn(void *data)
{
	struct acme *a = data;

	while (!kthread_should_stop()) {
		wait_event_interruptible(a->thread_wq,
					 READ_ONCE(a->thread_has_work) || kthread_should_stop());
		if (kthread_should_stop())
			break;
		WRITE_ONCE(a->thread_has_work, false);
		/* long-running, sleeping work goes here */
	}
	return 0;
}
```

The thread must check `kthread_should_stop()` regularly, including in its wait condition, so that
`kthread_stop()` can wake it and wait for it to return. Before writing one, check whether a workqueue
would do: threads cost memory and a scheduler entry even while idle, and getting their stop logic right
is easy to get wrong.

## Stopping everything cleanly

Most crashes involving timers and work happen at module unload or device unbind: a callback runs after
the memory it uses has been freed. Every deferred mechanism needs an explicit, *synchronous* stop:

```c
static void __exit acme_exit(void)
{
	struct acme *a = &acme;

	kthread_stop(a->thread);                 /* wakes it and waits for it to return */
	hrtimer_cancel(&a->sampler);             /* waits for a running callback */
	timer_shutdown_sync(&a->watchdog);       /* waits, and refuses any later re-arm */
	cancel_delayed_work_sync(&a->poll_work); /* handles work that re-queues itself */
	cancel_work_sync(&a->irq_work);
	destroy_workqueue(a->wq);
}
```

- The `_sync` variants wait for a callback that is already running on another CPU. The non-sync
  versions only remove pending entries and return while the callback may still be executing.
- Work that re-queues itself and timers that re-arm themselves need the right helper:
  `cancel_delayed_work_sync()` handles self-requeueing work, and `timer_shutdown_sync()` makes any later
  `mod_timer()` a no-op, so a work item cannot sneak the timer back in.
- Stop things in dependency order: here the timer callback queues `irq_work`, so the timer is shut
  down before that work is cancelled.
- Never call a `_sync` cancel from inside the callback it waits for, or while holding a lock that the
  callback takes. Both deadlock.

## References

- Linux kernel `Documentation/core-api/workqueue.rst`.
- Linux kernel `Documentation/timers/hrtimers.rst` and `Documentation/timers/delay_sleep_functions.rst`.
