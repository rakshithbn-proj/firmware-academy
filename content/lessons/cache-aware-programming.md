## The idea

Memory is a hierarchy. Every level is larger, slower and further away than the one above it, and data
moves in **cache lines** (64 bytes on most Arm A-class and x86 cores, 32 bytes on Cortex-M7). Fast code
does three things:

1. **Uses every byte of each line it fetches** (spatial locality).
2. **Reuses lines while they are still cached** (temporal locality).
3. **Lets the hardware overlap misses**: independent addresses and predictable strides, not pointer chains.

And on multicore parts, a fourth: **never makes two cores write to the same line** unless they truly share
the data.

## Why it matters

On a modern core a miss to DRAM costs as much time as hundreds of arithmetic instructions. Driver fast
paths, GPU runtimes, packet processing and robotics perception code are mostly limited by memory, not
arithmetic. Interviewers ask "why is this loop slow?" and expect locality, false sharing and the TLB in
the answer. In MCU firmware the same thinking decides what goes in TCM and how DMA buffers are laid out.

## Latency by working-set size: a measurement

A random pointer chase visits every element of an array once, in shuffled order. Each load depends on the
previous one, so nothing overlaps:

```c
size_t chase(const size_t *next, size_t start, size_t steps) {
    size_t i = start;
    while (steps--) i = next[i];        /* each load depends on the previous one */
    return i;
}
```

Measured on a 2.3 GHz Xeon VM (48 KiB L1D and 2 MiB L2 per core):

```text
random chase, working set      4 KiB: 1.4 ns per load
random chase, working set     32 KiB: 1.4 ns per load
random chase, working set    256 KiB: 4.1 ns per load
random chase, working set   2048 KiB: 16.9 ns per load
random chase, working set  16384 KiB: 183.3 ns per load
random chase, working set 131072 KiB: 226.3 ns per load
```

Each step lines up with a cache level: L1 (about 3 cycles), L2 (about 10), the edge of L2 and the shared
cache, then DRAM plus TLB misses (more than 400 cycles). That is a **160× range** for the same instruction.
The exact numbers vary by machine. The shape does not.

## Data layout: array of structs vs struct of arrays

```c
struct particle { float x, y, z, vx, vy, vz, mass, charge; };   /* 32 bytes, AoS */
float total_mass_aos(const struct particle *p, size_t n) {
    float m = 0;
    for (size_t i = 0; i < n; i++) m += p[i].mass;   /* uses 4 of every 32 bytes fetched */
    return m;
}
struct particles { float *x, *y, *z, *vx, *vy, *vz, *mass, *charge; };   /* SoA */
float total_mass_soa(const struct particles *p, size_t n) {
    float m = 0;
    for (size_t i = 0; i < n; i++) m += p->mass[i];  /* every byte fetched is used */
    return m;
}
```

Over 4 M particles: **AoS 13.5 ms, SoA 4.1 ms** per pass. The AoS loop brings 32 bytes into cache for every
4 it uses. SoA also lets the compiler vectorise, and on GPUs it is what makes memory accesses coalesce.
The trade-off: SoA is worse when you always use all the fields of one element together. Choose the layout
for the hot loop's access pattern, not for how the data looks on a whiteboard.

## False sharing: a measurement

Two threads each increment *their own* counter 50 million times:

```c
struct counters_shared { atomic_ulong a, b; };                    /* same cache line */
struct counters_padded { _Alignas(64) atomic_ulong a; _Alignas(64) atomic_ulong b; };
```

```text
false sharing: same line 2.92 s, padded 0.24 s
```

The padded version is **12× faster** with identical logic. With both counters in one line, every increment
needs the line in Modified state on its core, so the line bounces between the two cores' caches (see
[Cache Coherence, MESI and Memory Barriers](/lessons/coherence-and-barriers)). Common real cases: per-CPU statistics in one array, a
ring buffer's head and tail indices side by side, and a lock next to the data it protects when other
cores read that data. Linux provides `____cacheline_aligned_in_smp` and per-CPU variables
(`include/linux/percpu-defs.h`) for this. `perf c2c` finds false sharing in existing code.

**Background:** [Caches and Coherency](/lessons/caches-and-coherency) introduces cache lines; [Cache Coherence, MESI and Memory Barriers](/lessons/coherence-and-barriers) explains the coherence traffic that makes false sharing expensive.

## The TLB is a cache too

Each TLB entry maps one page. **TLB reach** is the number of entries times the page size. With 1,536
entries of 4 KiB that is 6 MiB. Random access to a larger working set takes TLB misses on top of cache
misses, and each miss costs a page-table walk. Remedies: huge pages (2 MiB or 1 GiB on AArch64 and x86-64;
`Documentation/admin-guide/mm/transhuge.rst`), keeping hot data contiguous, and, in GPU drivers, large
pages in the GPU page tables.

## Loop techniques

- **Traverse in memory order.** C arrays are row-major: loop over the last index innermost. Walking a
  4096 × 4096 float matrix by columns touches a new line, and often a new page, every access.
- **Blocking (tiling).** For algorithms that reuse data (matrix multiply, convolution, transposition),
  process tiles that fit in L1 or L2 so each line is reused many times before eviction. It is the same idea
  as shared-memory tiling on a GPU.
- **Prefetching.** Hardware prefetchers follow sequential and strided streams well. For irregular but
  computable addresses (hash-table probes for a batch of keys), `__builtin_prefetch(&table[h(k[i + 8])])`
  can overlap misses. Measure: a prefetch too early is evicted, too late is useless, and too many evict
  useful data.
- **Break dependency chains.** Several independent pointer chases (batch lookups) let an out-of-order core
  keep several misses in flight.

## In firmware

- **Cortex-M7**: L1 caches of 4–64 KB plus **TCM**. Put ISR code, the stack and hot control-loop data in
  ITCM/DTCM for single-cycle, deterministic access, and keep DMA buffers cache-line aligned. Tightly
  coupled memory trades capacity for determinism.
- **Code layout matters too**: a hot loop that straddles two flash lines, or an ISR evicted by a large
  logging routine, can add unpredictable wait states. Linker-script placement ([Linker Scripts and the Memory Map](/lessons/linker-scripts))
  is a cache optimisation.
- **Real-time**: caches improve the average case and make the worst case harder to bound. Cache locking,
  partitioning (for example Arm DynamIQ cache partitioning, Intel CAT) and TCM are the tools safety
  designs use.

## Debug this

*A 4-core data-acquisition service keeps per-channel statistics in `struct stats ch[64]`, each 16 bytes,
updated by whichever core handles that channel's interrupts. Throughput falls as cores are added. Each
core is at 100 % and IPC is low.*

Diagnosis: four channels share each 64-byte line, so cores handling neighbouring channels false-share.
More cores means more line bouncing. Confirm with `perf c2c record` / `perf c2c report` (HITM on the
`ch` array) or a PMU coherence event. Fix: align each entry to its own cache line, or better, keep
per-CPU statistics and sum them only when reported.

## Interview answer

> **"Two threads update different variables and it's slower than one thread. Why?"**
> "Most likely false sharing. Coherence works on whole cache lines, so if both variables sit in the same
> 64-byte line, each write needs the line in Modified state on that core, and it bounces between caches
> every time. On the VM I measured, padding two counters onto separate lines made the loop 12× faster.
> I'd confirm with `perf c2c`, then align the hot per-thread data to the line size or use per-CPU data.
> More generally I think about layout from the hot loop's access pattern: struct of arrays if I touch one
> field across many elements, keep the working set within cache and TLB reach, and avoid pointer chasing."

## References

- U. Drepper, "What Every Programmer Should Know About Memory" (2007).
- Linux kernel `include/linux/percpu-defs.h`, `Documentation/admin-guide/mm/transhuge.rst` (v6.17); the
  `perf-c2c` manual page in `tools/perf/Documentation/`.
- Arm Cortex-M7 Technical Reference Manual (caches and TCM).
- J. Hennessy and D. Patterson, *Computer Architecture: A Quantitative Approach*, chapter 2 (memory
  hierarchy design).
