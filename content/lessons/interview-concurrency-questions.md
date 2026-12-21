## What interviewers are testing

Concurrency questions separate firmware candidates more than any other topic, because the bugs are real,
expensive and hard to reproduce. Interviewers want to see that you can **spot shared state**, explain
**exactly which interleaving breaks it**, and choose the **cheapest correct fix** for the platform. Name the
interleaving step by step ("the main loop reads `pending`, the TX interrupt fires and sets its bit, the main
loop writes back the old value"). That is far more convincing than "it might be a race".

## "What is a race condition? Show me one."

> A race condition is a bug where the result depends on the timing of two or more execution contexts that
> access shared data, at least one of them writing, without enough synchronisation. In firmware the
> contexts are usually the main loop or a task and an interrupt handler, or two tasks, or a CPU and a DMA
> engine.

The classic example is a read-modify-write on flags shared with interrupts:

```c
#define EV_RX 0x01u
#define EV_TX 0x02u

extern volatile uint8_t pending;          /* ISRs set bits; the main loop clears them */
void handle_rx(void);
void handle_tx(void);

void poll_events_racy(void)
{
    if (pending & EV_RX) {
        pending &= (uint8_t)~EV_RX;       /* read, modify, write: a TX interrupt in between is lost */
        handle_rx();
    }
}
```

`volatile` makes every access happen, but `&=` is still three steps: load, AND, store. If the TX interrupt
sets its bit between the load and the store, the store writes back the old value and the TX event
disappears. Fixes, from simplest:

- a **critical section**: disable interrupts (or just that interrupt) around the read-modify-write;
- **atomic operations**, where the core supports them;
- **single-writer design**: one flag variable per event, so each is written by only one side, or a queue.

With C11 atomics, taking every pending event in one atomic step:

```c
extern _Atomic uint8_t pending_events;    /* ISRs: atomic_fetch_or(&pending_events, EV_xx) */

void poll_events(void)
{
    uint8_t ev = atomic_exchange(&pending_events, 0u);  /* take every event at once */
    if (ev & EV_RX)
        handle_rx();
    if (ev & EV_TX)
        handle_tx();
}
```

Mention the platform caveat: Cortex-M3 and later implement such atomics with exclusive load/store
instructions; Cortex-M0 has none, so atomic operations become library calls that usually disable
interrupts, or fail to link until you provide them. Knowing that shows you've looked at the generated code.

## "Why can't I just read a 64-bit counter?"

A 32-bit microcontroller reads a 64-bit value in two loads. If an interrupt updates it between them, you get
the high half of one value and the low half of another. Extending a 32-bit hardware timer with an overflow
count kept by an ISR has the same problem:

```c
extern volatile uint32_t overflow_count;   /* incremented by the timer overflow ISR */
uint32_t timer_counter(void);              /* reads the free-running 32-bit hardware counter */

/* A 64-bit time from two 32-bit halves. Reading them in sequence is not atomic:
 * re-read the high half until it didn't change during the read. */
uint64_t now_ticks(void)
{
    uint32_t hi, lo;
    do {
        hi = overflow_count;
        lo = timer_counter();
    } while (hi != overflow_count);
    return ((uint64_t)hi << 32) | lo;
}
```

If the counter wraps and the ISR runs between the two reads, the first attempt pairs the old high half with
the new, small low half, so time jumps backwards by about 2³². The loop notices that the high half changed
and retries. The senior follow-up: this assumes the overflow ISR can run. If `now_ticks()` is called with
interrupts disabled, the counter can wrap with the ISR still pending, and the code must also check the
timer's pending-overflow flag.

## ISR design questions

*"What should and shouldn't an ISR do?"*

> Do the minimum that must happen at interrupt time: read the data or status that would otherwise be
> lost, clear the interrupt source, hand off to a task or the main loop (a queue, a flag, a semaphore), and
> return. Don't block, allocate, print, or take a mutex. Keep it bounded so its worst-case time can go
> into the timing analysis of everything it preempts.

Follow-ups to be ready for:

- **Clearing the flag**: on some peripherals the flag must be cleared early, or a write must complete
  (with a barrier or read-back) before returning, or the interrupt immediately fires again.
- **Interrupt priorities and nesting**: higher-priority interrupts preempt lower ones; shared data between
  two ISRs needs the same care as ISR-to-task.
- **RTOS-aware ISRs**: only call the "from ISR" API variants, and only from interrupts at or below the
  priority the RTOS allows to make kernel calls (on FreeRTOS for Cortex-M,
  `configMAX_SYSCALL_INTERRUPT_PRIORITY`).
- **Latency vs throughput**: deferring work to a task adds latency but keeps other interrupts responsive.

## Priority inversion

*"What is priority inversion and how do you prevent it?"*

> A high-priority task blocks on a mutex held by a low-priority task. A medium-priority task, which doesn't
> need the mutex, preempts the low-priority one, so the high-priority task waits for the medium one:
> effectively running at the lowest priority. The bound on the wait disappears.

The well-known example is the Mars Pathfinder lander in 1997, which kept resetting because a high-priority
bus management task was blocked this way and a watchdog detected the missed deadline. The fix was enabling
priority inheritance on the mutex. Remedies:

- **Priority inheritance**: the mutex holder temporarily runs at the priority of the highest waiter. Most
  RTOS mutexes support it (FreeRTOS mutexes do; binary semaphores don't).
- **Priority ceiling**: the holder runs at a fixed ceiling priority as soon as it takes the mutex, which
  also prevents deadlock between tasks using the same set of mutexes.
- **Design it out**: keep critical sections short, avoid sharing between very different priorities, or
  give the resource to a single server task that others send requests to.

## Design a lock-free queue

*"Pass bytes from a UART ISR to a task without disabling interrupts."* The expected answer is a
**single-producer, single-consumer (SPSC) ring buffer**. Its key property: each index is written by only one
side, so no read-modify-write is shared.

```c
#define QSIZE 16u                     /* power of two */

struct spsc {
    _Atomic uint32_t head;            /* written only by the producer */
    _Atomic uint32_t tail;            /* written only by the consumer */
    uint8_t buf[QSIZE];
};

/* Producer side (for example an ISR). Indices run freely and wrap; head - tail
 * is the fill level, which works because QSIZE divides 2^32. */
bool spsc_push(struct spsc *q, uint8_t v)
{
    uint32_t head = atomic_load_explicit(&q->head, memory_order_relaxed);
    uint32_t tail = atomic_load_explicit(&q->tail, memory_order_acquire);

    if (head - tail == QSIZE)
        return false;                 /* full: caller counts the overflow */
    q->buf[head % QSIZE] = v;
    /* release: the data write above becomes visible before the new head */
    atomic_store_explicit(&q->head, head + 1u, memory_order_release);
    return true;
}

/* Consumer side (for example a task). */
bool spsc_pop(struct spsc *q, uint8_t *v)
{
    uint32_t tail = atomic_load_explicit(&q->tail, memory_order_relaxed);
    uint32_t head = atomic_load_explicit(&q->head, memory_order_acquire);

    if (head == tail)
        return false;                 /* empty */
    *v = q->buf[tail % QSIZE];
    /* release: we finished reading the slot before the producer may reuse it */
    atomic_store_explicit(&q->tail, tail + 1u, memory_order_release);
    return true;
}
```

Points to make while you write it:

- **Free-running indices** avoid the "one slot always empty" trick: full is `head - tail == QSIZE`, empty is
  `head == tail`, and unsigned wrap-around keeps the difference right because the size is a power of two.
- **Ordering**: the producer must write the data before publishing the new `head` (release), and the
  consumer must read `head` before reading the data (acquire). On a single-core Cortex-M the hardware
  doesn't reorder these accesses, but the compiler can; on multicore or Cortex-A the hardware can too.
  Plain `volatile` stops the compiler from removing accesses but doesn't order the non-volatile buffer
  writes against them.
- **Only one producer and one consumer.** Two producers would race on `head`; that needs a lock or a
  compare-and-swap design.
- **What happens when it's full?** Decide explicitly: drop new data and count it, overwrite old data, or
  apply flow control (RTS/CTS). Silent loss is the wrong answer.

This exact code passes a host stress test of five million items between two threads, and ThreadSanitizer
reports no data races. Mentioning how you'd test it, with a stress test plus a race detector on the host,
earns credit.

## Answering well

- Draw the timeline: two columns, one per context, and the instruction where the switch happens.
- Say what each fix costs: interrupt latency for critical sections, portability for atomics, memory and
  latency for queues.
- Tie answers to experience: "we had a lost-event bug exactly like this; we found it by adding a counter
  for every event set and handled, and the two diverged".
