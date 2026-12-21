## The idea

Since C11 and C++11 the language has a **memory model**: a precise set of rules about what one thread may
observe of another thread's memory accesses. Two rules carry most of the weight:

1. **A data race is undefined behaviour.** If two threads access the same non-atomic object, at least one
   access is a write, and nothing orders them (no lock, no atomic synchronisation), the whole program has
   no defined meaning. The compiler may assume races never happen.
2. **Atomics give you both indivisibility and ordering.** An `_Atomic` / `std::atomic` access never tears,
   and the `memory_order` argument says what *other* memory the access orders.

`volatile` is neither. It tells the compiler "every access to this object is observable, so perform it
exactly as written". That is the right tool for a memory-mapped register. It says nothing about atomicity
or about ordering with ordinary memory, and it does not stop the CPU from reordering.

## Why it matters

Every multicore SoC, every ISR that shares data with a task, and every driver that talks to a DMA
engine relies on ordering. The failures are intermittent, depend on the optimisation level, and differ
between x86 development machines (strongly ordered) and Arm targets (weakly ordered). "It works on my
laptop" is the usual symptom. Interviewers for NVIDIA, Qualcomm and Arm systems roles ask about this
early, because it shows whether a candidate reasons from rules or from habits.

**Background:** what `volatile` does for registers, and what it does not, is the subject of [volatile and Memory-Mapped I/O](/lessons/volatile-and-mmio). This lesson starts where that one stops: ordering and atomicity between threads and cores.

## volatile is not atomic: a measurement

Four threads each increment two counters a million times: one `volatile unsigned`, one `atomic_uint`.

```c
volatile unsigned vcount;     /* volatile: every access happens, but ++ is load-add-store */
atomic_uint acount;
static void *worker(void *arg) {
    (void)arg;
    for (int i = 0; i < N; i++) {
        vcount++;                                                  /* data race */
        atomic_fetch_add_explicit(&acount, 1, memory_order_relaxed); /* atomic RMW */
    }
    return NULL;
}
```

Three runs on a 4-vCPU x86-64 VM (gcc 13, `-O2`):

```text
expected 4000000  volatile 1877968  atomic 4000000
expected 4000000  volatile 2033618  atomic 4000000
expected 4000000  volatile 1907074  atomic 4000000
```

About half of the volatile increments were lost: two threads load the same value, both add one, and both
store it back. Built with `-fsanitize=thread`, the same program reports the race directly:

```text
WARNING: ThreadSanitizer: data race (pid=2973)
  Read of size 4 at 0x56464a43d018 by thread T2:
    #0 worker race_small.c:10
  Previous write of size 4 at 0x56464a43d018 by thread T1:
    #0 worker race_small.c:10
  Location is global 'vcount' of size 4
```

On a single-core Cortex-M the same bug appears when an ISR increments a counter that `main` also
increments. That happens less often, but the cause is identical.

## Ordering: the message-passing pattern

The most common concurrency pattern in systems code is to publish data, then raise a flag:

```c
int payload;                     /* plain data */
atomic_bool ready;               /* the flag that publishes it */

void producer(void) {
    payload = 42;                                              /* (1) write the data */
    atomic_store_explicit(&ready, true, memory_order_release); /* (2) publish */
}

int consumer(void) {
    while (!atomic_load_explicit(&ready, memory_order_acquire)) /* (3) wait for the flag */
        ;
    return payload;                                             /* (4) guaranteed to read 42 */
}
```

The rule: a **release** store *synchronises with* an **acquire** load that reads the value it wrote.
Everything sequenced before the release (1) *happens before* everything after the acquire (4). Without the
release/acquire pair, both the compiler and an Arm core may make (2) visible before (1), and the consumer
reads a stale `payload`.

The orderings, from weakest to strongest:

| Order | Guarantees | Typical use |
|---|---|---|
| `relaxed` | Atomicity only; no ordering of other memory | statistics counters, reference counts (increment side) |
| `acquire` (loads) | Later accesses cannot move before this load | consuming a published flag or pointer, taking a lock |
| `release` (stores) | Earlier accesses cannot move after this store | publishing data, releasing a lock |
| `acq_rel` (RMW) | Both, for read-modify-write operations | lock-free stack push and pop, reference-count decrement |
| `seq_cst` (default) | Acquire/release plus one total order over all seq_cst operations | when two threads each store one variable and load the other (Dekker-style) |

`seq_cst` is the default for a reason: it is the only ordering under which "store my flag, then check
yours" works. Under acquire/release, both threads in a store-buffering test can read 0. x86 allows this
too: the Intel SDM's memory-ordering rules say a load may be reordered with an older store to a different
location. Use weaker orders deliberately and comment why.

## What the hardware actually runs

Here is the same code compiled by clang for AArch64 at `-O2`, with real output and directives removed:

```text
producer:
	adrp	x8, payload
	mov	w9, #42
	mov	w10, #1
	str	w9, [x8, :lo12:payload]     // plain store of the data
	adrp	x8, ready
	add	x8, x8, :lo12:ready
	stlrb	w10, [x8]                  // store-release
	ret
consumer:
	adrp	x8, ready
	add	x8, x8, :lo12:ready
.LBB1_1:
	ldarb	w9, [x8]                   // load-acquire
	tbz	w9, #0, .LBB1_1
	adrp	x8, payload
	ldr	w0, [x8, :lo12:payload]
	ret
```

Armv8 has **load-acquire (`LDAR`) and store-release (`STLR`)** instructions, so no separate `DMB` barrier
is needed. With `memory_order_relaxed` the flag store becomes a plain `strb`, and the guarantee is gone.

Read-modify-write atomics depend on the architecture version. Here is `atomic_fetch_add_explicit(&hits, 1,
memory_order_relaxed)`:

```text
// -march=armv8-a: load-exclusive / store-exclusive retry loop
.LBB2_1:
	ldxr	w9, [x8]
	add	w9, w9, #1
	stxr	w10, w9, [x8]
	cbnz	w10, .LBB2_1
// -march=armv8.1-a: one Large System Extensions (LSE) instruction
	ldadd	w8, w8, [x9]
```

The exclusive-monitor loop can fail and retry under contention. LSE atomics are executed near the cache
or interconnect and scale much better on many-core parts. Cortex-M3/M4/M7 have `LDREX`/`STREX`.
Cortex-M0/M0+ (Armv6-M) have neither, so the toolchain implements atomics by masking interrupts, or
leaves them unimplemented.

## Where volatile is still right

- **Memory-mapped registers**: `volatile` keeps every access. For ordering against DMA or other observers,
  add the architecture's barrier (`__DSB()`, Linux `wmb()`, or `writel()`, which includes one).
- **A flag shared between an ISR and `main` on a single-core MCU**: `volatile sig_atomic_t` or a naturally
  aligned word works in practice. A C11 atomic says what you mean and is portable to the day the code
  moves to a dual-core part.
- **`setjmp`/`longjmp`** locals, and variables inspected by a debugger.

Never use `volatile` to share data between threads on an OS. The Linux kernel has its own model:
`READ_ONCE()`/`WRITE_ONCE()` stop the compiler from tearing or fusing accesses, and
`smp_load_acquire()`/`smp_store_release()` and the `atomic_t` API supply ordering. See
`Documentation/memory-barriers.txt` and `tools/memory-model/` in the kernel tree.

## Debug this

*A sensor driver on a quad-core Cortex-A53 fills a struct, then sets `buf->valid = 1`. A reader thread on
another core polls `valid` and occasionally logs a sample with a stale timestamp. The bug never reproduces
on the x86 simulator. Both fields are plain `int`, and `valid` was recently made `volatile` "to fix it".*

Diagnosis: this is a message-passing pattern without release/acquire. `volatile` stops the compiler from
caching `valid`, but the A53 may make the `valid` store visible before the timestamp store, and the reader
may load the timestamp early. x86's stronger ordering hides it. The fix is
`atomic_store_explicit(&buf->valid, 1, memory_order_release)` and an acquire load on the reader side, or
`smp_store_release`/`smp_load_acquire` in the kernel. Then add a TSan or KCSAN run to CI so the next one is
caught.

## Interview answer

> **"What's the difference between volatile and atomic?"**
> "`volatile` is about the compiler: every access is performed exactly as written, which is what I need for
> memory-mapped registers. It gives no atomicity — `x++` on a volatile is still load, add, store — and no
> ordering with other memory, and the CPU can still reorder it. Atomics give indivisible operations plus a
> memory order. With release on the publishing store and acquire on the consuming load, everything written
> before the release is visible after the acquire. On AArch64 that compiles to STLR and LDAR, with no
> separate barrier. Unsynchronised sharing of a plain variable is a data race, which is undefined behaviour,
> so the fix is never 'add volatile'."
>
> Likely follow-ups: *When would you use relaxed?* (Counters where only the total matters.) *Why is seq_cst
> the default?* (The store-buffering case.) *What does the kernel use?* (`READ_ONCE`, `smp_*` barriers,
> `atomic_t`.)

## References

- ISO C11 §5.1.2.4 and §7.17; C++ [intro.races] and [atomics.order].
- Linux kernel `Documentation/memory-barriers.txt`, `Documentation/atomic_t.txt` and
  `tools/memory-model/Documentation/explanation.txt` (v6.17).
- Linux kernel `arch/arm64/include/asm/atomic_lse.h` and `atomic_ll_sc.h`: the two AArch64 atomic
  implementations shown above.
- Intel 64 and IA-32 Architectures Software Developer's Manual, Vol. 3A, the "Memory Ordering" section of the Multiple-Processor Management chapter.
