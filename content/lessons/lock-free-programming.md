## The idea

A data structure is **lock-free** if, whatever the scheduler does, *some* thread always makes progress.
No thread can block the others by being preempted while holding a lock. The building blocks are the
atomics and memory orders from the previous lesson, plus one new primitive: **compare-and-swap (CAS)**.

| Guarantee | Meaning | Example |
|---|---|---|
| Blocking | A stalled thread can stop everyone | mutex-protected queue |
| Obstruction-free | A thread running alone finishes | some STM designs |
| Lock-free | The system as a whole always progresses; one thread may starve | CAS-loop stack, MPMC queue below |
| Wait-free | Every thread finishes in a bounded number of its own steps | SPSC ring below, `fetch_add` counters |

## Why it matters

- **ISRs cannot take locks.** An ISR that waits for a lock held by the task it interrupted deadlocks. The
  standard fix on an MCU is a single-producer single-consumer (SPSC) ring between ISR and task.
- **Real-time threads must not wait for low-priority ones.** A lock-free hand-off removes priority
  inversion from that path.
- **Throughput under contention.** Network, GPU-driver and logging fast paths use lock-free rings
  because a contended lock serialises every core.

The cost is subtlety. Most lock-free bugs are ordering bugs that appear once a week on one architecture.
Use a lock unless you have measured a reason not to. Interviewers often ask for an SPSC queue on the
whiteboard, then ask why it is correct.

## SPSC ring buffer: wait-free with two indices

There is one writer per index, so no CAS is needed. Free-running unsigned indices make full and empty
unambiguous: `head - tail` is the fill level, even after the indices wrap.

```c
#define RING_SIZE 256u                      /* power of two */
_Static_assert((RING_SIZE & (RING_SIZE - 1)) == 0, "RING_SIZE must be a power of two");

struct spsc {
    _Alignas(64) atomic_uint head;          /* written only by the producer */
    _Alignas(64) atomic_uint tail;          /* written only by the consumer */
    uint32_t buf[RING_SIZE];
};

bool spsc_push(struct spsc *q, uint32_t v) {
    unsigned head = atomic_load_explicit(&q->head, memory_order_relaxed); /* our own index */
    unsigned tail = atomic_load_explicit(&q->tail, memory_order_acquire); /* consumer's index */
    if (head - tail == RING_SIZE)
        return false;                                  /* full */
    q->buf[head & (RING_SIZE - 1)] = v;                /* write the slot... */
    atomic_store_explicit(&q->head, head + 1, memory_order_release); /* ...then publish it */
    return true;
}

bool spsc_pop(struct spsc *q, uint32_t *out) {
    unsigned tail = atomic_load_explicit(&q->tail, memory_order_relaxed);
    unsigned head = atomic_load_explicit(&q->head, memory_order_acquire); /* see published slots */
    if (head == tail)
        return false;                                  /* empty */
    *out = q->buf[tail & (RING_SIZE - 1)];             /* read the slot... */
    atomic_store_explicit(&q->tail, tail + 1, memory_order_release); /* ...then free it */
    return true;
}
```

Why each order is needed:

- **Producer release on `head`**: the slot write must be visible before the new `head`. Otherwise the
  consumer reads an unwritten slot.
- **Consumer acquire on `head`**: pairs with that release.
- **Consumer release on `tail`**: the slot read must complete before the producer is told the slot is
  free. Otherwise the producer overwrites data that is still being read.
- **Producer acquire on `tail`**: pairs with that release.
- **`_Alignas(64)`** puts each index on its own cache line. Without it, every push invalidates the
  consumer's line and every pop invalidates the producer's (false sharing).

This was verified with 2 million items between two threads, in order, with ThreadSanitizer clean. With
the producer's release changed to relaxed, TSan reports a data race on the slot:

```text
WARNING: ThreadSanitizer: data race (pid=3165)
  Read of size 4 at 0x558932b86184 by thread T2:
  Previous write of size 4 at 0x558932b86184 by thread T1:
```

On a single-core Cortex-M with the ISR as producer, the same code works unchanged. The orders then only
constrain the compiler, and they cost nothing extra on most cores.

## Compare-and-swap loops

CAS atomically does "if `*obj == expected`, store `desired` and succeed; otherwise copy `*obj` into
`expected` and fail". A lock-free update reads, computes, and retries if someone else got there first:

```c
struct node { struct node *next; int value; };
static _Atomic(struct node *) top;

void stack_push(struct node *n) {
    struct node *old = atomic_load_explicit(&top, memory_order_relaxed);
    do {
        n->next = old;                       /* link to the top we last saw */
    } while (!atomic_compare_exchange_weak_explicit(&top, &old, n,
                 memory_order_release,       /* success: publish n->next and n */
                 memory_order_relaxed));     /* failure: 'old' now holds the new top; retry */
}
```

`_weak` may fail **spuriously** (an LL/SC reservation lost to an interrupt or a cache-line eviction), so
it belongs in a loop. In a loop it is cheaper than `_strong` on LL/SC machines. On Armv8.1+ the compiler
emits a single `CAS` instruction.

## The ABA problem

Pop from that stack naively: read `top = A`, read `A->next = B`, then CAS `top` from A to B. Between the
read and the CAS, another thread pops A, pops B, frees B, and pushes A back. `top` is A again, so the CAS
succeeds and installs B, which has been freed. The pointer value matched, but the state had changed.

Defences:

1. **Tagged pointers / version counters**: CAS a {pointer, counter} pair (double-width CAS, `CASP` on
   Armv8.1, `cmpxchg16b` on x86-64), or pack a counter into an index. Every change bumps the counter.
2. **Safe memory reclamation**: never reuse a node while a reader might still hold it. Options are hazard
   pointers, epoch-based reclamation, or, in the kernel, **RCU**.
3. **Avoid the pattern**: index-based rings with sequence numbers (below) have no ABA, because each slot
   carries the lap it belongs to.

## A bounded MPMC queue (Vyukov's design)

With many producers and many consumers, each side must claim a slot with CAS. Each cell's sequence number
says whose turn it is:

```c
bool mpmc_push(struct mpmc *q, uint32_t v) {
    size_t pos = atomic_load_explicit(&q->enq, memory_order_relaxed);
    for (;;) {
        struct cell *c = &q->cells[pos & (MPMC_SIZE - 1)];
        size_t seq = atomic_load_explicit(&c->seq, memory_order_acquire);
        intptr_t diff = (intptr_t)seq - (intptr_t)pos;
        if (diff == 0) {                      /* cell free for this lap: try to claim it */
            if (atomic_compare_exchange_weak_explicit(&q->enq, &pos, pos + 1,
                    memory_order_relaxed, memory_order_relaxed)) {
                c->data = v;
                atomic_store_explicit(&c->seq, pos + 1, memory_order_release); /* hand to consumers */
                return true;
            }                                 /* lost the race: pos was reloaded, retry */
        } else if (diff < 0) {
            return false;                     /* full: the cell still holds last lap's data */
        } else {
            pos = atomic_load_explicit(&q->enq, memory_order_relaxed); /* someone else moved on */
        }
    }
}
```

`pop` mirrors it: it waits for `seq == pos + 1`, and frees the cell for the next lap with
`seq = pos + MPMC_SIZE`. Cells start with `seq = index`. With 4 producers and 4 consumers moving 800,000
items, every item arrived exactly once (checked with a checksum), and TSan was clean.

## Practice

Do the **SPSC ring indices** exercise in Practice → Coding exercises. Then answer on paper: in
`spsc_push`, what goes wrong if the slot write and the `head` store are swapped in the source?

## Debug this

*A UART ISR pushes bytes into a 64-byte ring and a task pops them. After weeks of field use, a device
occasionally outputs one corrupted byte in a log line. The ring uses free-running `uint8_t head, tail`, and
`push` checks `if (head - tail == RING_SIZE) return false;` with `RING_SIZE` 64.*

Diagnosis: with 8-bit free-running indices, `head - tail` is computed in `int` after promotion, so once
`head` wraps past 255 (for example `head` 58, `tail` 250 when the ring is full) the difference is −192, not 64. The full check never fires after a wrap, and the
producer overwrites unread data. Fix it with `(uint8_t)(head - tail)`, or with indices wider than the ring
needs (`unsigned`), and add a unit test that runs the indices through the wrap.

## Interview answer

> **"Design a lock-free queue between an ISR and a task."**
> "Single producer, single consumer, so I'd use a power-of-two ring with two free-running indices. Each
> index has exactly one writer, so no CAS is needed and both operations are wait-free. The producer
> writes the slot, then stores `head` with release. The consumer loads `head` with acquire, reads the
> slot, then stores `tail` with release so the producer can't overwrite a slot being read. Full is
> `head - tail == N`, empty is `head == tail`, and unsigned wrap-around keeps that correct. I'd put the
> indices on separate cache lines on a multicore part. With multiple producers I'd need CAS to claim
> slots. A per-cell sequence number avoids ABA. I'd still ask whether a short critical section is
> simpler. Lock-free only pays off if contention or priority inversion is a real problem."

## References

- Linux kernel `Documentation/core-api/circular-buffers.rst`, `include/linux/kfifo.h`,
  `include/linux/llist.h` (v6.17): production lock-free rings and lists.
- D. Vyukov, "Bounded MPMC queue", 1024cores.net: the design used above.
- M. Herlihy and N. Shavit, *The Art of Multiprocessor Programming* (progress conditions, ABA, hazard
  pointers).
- R. K. Treiber, *Systems Programming: Coping with Parallelism*, IBM Research Report RJ 5118, 1986 (the
  lock-free stack).
