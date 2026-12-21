## Two halves of interrupt work

When a device raises an interrupt, Linux runs your handler in **hard-IRQ context**: interrupts on
that line are masked, you are not in any process, and you **must not sleep**. So the classic design splits
the work:

- **Top half**: the handler itself. It confirms the interrupt is yours, acknowledges or masks it in the
  device, grabs urgent data, and returns quickly (microseconds).
- **Bottom half**: deferred work that does everything else, in a context with fewer restrictions.

## Requesting an interrupt

```c
irq = platform_get_irq(pdev, 0);
ret = devm_request_irq(dev, irq, my_isr, IRQF_SHARED, dev_name(dev), priv);
```

```c
static irqreturn_t my_isr(int irq, void *dev_id)
{
    struct my_priv *p = dev_id;
    u32 st = readl(p->base + STATUS);

    if (!(st & ST_PENDING))
        return IRQ_NONE;          /* shared line: someone else's interrupt */
    writel(st, p->base + STATUS); /* ack in the device before returning */
    p->last_status = st;
    return IRQ_HANDLED;
}
```

Return `IRQ_NONE` when it wasn't your device. On a shared line the kernel tries every handler, and if a
line keeps firing with nobody claiming it, the kernel disables it ("nobody cared").

## Threaded IRQs: the default choice

Most modern drivers use a **threaded interrupt**: a small hard handler, plus a kernel thread that runs
the rest **in process context, where sleeping is allowed** (mutexes, I²C/SPI transfers, `msleep`).

```c
ret = devm_request_threaded_irq(dev, irq, NULL, my_thread_fn,
                                IRQF_ONESHOT, dev_name(dev), priv);
```

```c
static irqreturn_t my_thread_fn(int irq, void *dev_id)
{
    struct my_priv *p = dev_id;
    u8 val;

    regmap_read(p->map, REG_INT_SRC, &val);   /* I²C read: may sleep, OK here */
    /* … handle event … */
    return IRQ_HANDLED;
}
```

With a `NULL` primary handler you **must** pass `IRQF_ONESHOT`. The line stays masked until the
thread finishes, so a level-triggered interrupt doesn't storm. This is *the* pattern for devices on
slow buses (I²C/SPI sensors, PMICs, touch controllers), because you cannot talk to them from hard-IRQ
context.

## Other deferral mechanisms

| Mechanism | Context | May sleep? | Typical use |
|---|---|---|---|
| Threaded IRQ handler | kernel thread (process) | yes | most device interrupts |
| Workqueue (`schedule_work`) | kernel worker thread (process) | yes | deferred jobs not tied to one IRQ, retries, delays (`delayed_work`) |
| Softirq | interrupt context | no | networking, block layer, timers (core kernel only) |
| Tasklet | softirq context | no | legacy drivers; being phased out in favour of threaded IRQs and BH workqueues |

Rule of thumb: **threaded IRQ** for interrupt follow-up, **workqueue** for other deferred work. Write
new code without tasklets.

## Which contexts may sleep?

- **Hard-IRQ handler**: no.
- **Softirq / tasklet / timer callback**: no.
- **Code holding a spinlock** (or with interrupts or preemption disabled): no.
- **Threaded IRQ handler, workqueue item, process context (syscalls, probe)**: yes.

"Sleeping" includes `mutex_lock`, `msleep`, `kmalloc(GFP_KERNEL)`, `copy_to_user`, and most bus
transfers on I²C/SPI. In atomic context use `GFP_ATOMIC`, spinlocks and `udelay` (sparingly).
Enable `CONFIG_DEBUG_ATOMIC_SLEEP`: it prints a warning with a backtrace the first time you sleep where you
mustn't.

## Inspecting interrupts

- `/proc/interrupts`: per-CPU counts for each IRQ, its controller and its trigger type. If the count
  doesn't move, the interrupt isn't arriving (check the DT `interrupts` property, the trigger type and
  pinmux).
- `/proc/irq/<n>/smp_affinity`: which CPUs may service it.
- Threaded handlers show up as `irq/<n>-<name>` kernel threads, so their priority can be tuned. This
  matters with PREEMPT_RT.

## References

- Linux kernel `Documentation/core-api/genericirq.rst`.
- Linux kernel `include/linux/interrupt.h` (`request_threaded_irq`, `IRQF_ONESHOT`).
- J. Corbet, A. Rubini and G. Kroah-Hartman, *Linux Device Drivers*, 3rd edition (O'Reilly, 2005; APIs have since changed, concepts still hold), chapter 10.
