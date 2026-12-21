## The idea

Every core has private caches, but all cores must agree on the value at each address. **Cache coherence**
guarantees that for a *single* location: writes are serialised, and every core eventually sees the latest
one. **Memory consistency** (the memory model) is a separate question: in what order do accesses to
*different* locations become visible? Coherence comes free in hardware. Consistency on Arm is **weak**,
and you buy ordering with barriers or acquire/release instructions.

## Why it matters

Coherence traffic explains false sharing and the cost of contended atomics. The weak memory model
explains why driver code needs `dma_wmb()` before handing a descriptor to a device, why `writel()` is
slower than `writel_relaxed()`, and why code that is correct on x86 fails on Arm. Interviewers for Arm,
Qualcomm and NVIDIA systems roles regularly ask candidates to walk through MESI and to pick a barrier.

**Background:** cache organisation and the clean and invalidate operations for DMA are covered in [Caches and Coherency](/lessons/caches-and-coherency). The language-level side, C11 atomics and memory orders, is in [The C/C++ Memory Model and Atomics](/lessons/memory-model-and-atomics). This lesson connects the two at the hardware level.

## MESI: a cache line's states

| State | Meaning | Can read locally? | Can write locally? |
|---|---|---|---|
| **M**odified | only copy, dirty (memory is stale) | yes | yes |
| **E**xclusive | only copy, clean | yes | yes, silently becoming M |
| **S**hared | possibly other copies, clean | yes | no: must invalidate the others first |
| **I**nvalid | not present | no (miss) | no (miss) |

A worked sequence for one line X with two cores:

| Step | Access | Core 0 | Core 1 | Bus/interconnect traffic |
|---|---|---|---|---|
| 1 | C0 reads X | I → **E** | I | read; no other copy, so Exclusive |
| 2 | C1 reads X | E → **S** | I → **S** | read; C0 snooped, supplies or acknowledges |
| 3 | C0 writes X | S → **M** | S → **I** | upgrade/invalidate: C1's copy is killed |
| 4 | C1 reads X | M → **S** (writes back) | I → **S** | C0 must supply the dirty data |
| 5 | C1 writes X | S → **I** | S → **M** | invalidate |

Variants: **MOESI** (used by AMD, and the model Arm CHI's cache states map onto) adds **O**wned, a dirty line that is shared. In step 4,
C0 goes M → O and supplies the data without writing memory. **MESIF** (Intel) adds **F**orward, which
designates one sharer to answer requests.

Notice steps 3 and 5: **every write to a shared line costs a round trip** to invalidate the other copies.
A contended atomic counter, a spinlock, or two variables that share a line (false sharing) make the line
ping-pong between cores. Each transfer can cost tens to hundreds of cycles, depending on the distance.

## Snooping vs directories

- **Snooping**: every miss is broadcast and every cache checks its tags. Simple and fast for a few cores.
  Arm's ACE protocol, used with the CCI interconnects, works this way.
- **Directory-based**: a home node tracks which caches hold each line and sends targeted snoops. It scales
  to many cores. Arm CHI with CMN mesh interconnects uses home nodes with **snoop filters**. That is why
  Neoverse servers and large automotive SoCs scale to tens of cores.
- **I/O coherence**: a DMA master that snoops CPU caches (ACE-Lite) needs no cache maintenance. In device
  tree it is marked `dma-coherent`.

## The Arm memory model is weakly ordered

On Armv8-A, Normal memory accesses to different addresses may be observed out of order, unless something
orders them. Armv8 is *other-multi-copy-atomic*: once a store is visible to another core, it is visible
to all of them. That rules out some exotic outcomes that older architectures allowed. Two litmus tests
matter most:

| Test | Code (x, y initially 0) | Forbidden result needs |
|---|---|---|
| Message passing | T0: `x=1; y=1` · T1: `r1=y; r2=x` | r1=1, r2=0 is forbidden if T0's stores are ordered (release or `DMB ISHST`) **and** T1's loads are ordered (acquire or `DMB ISHLD`) |
| Store buffering | T0: `x=1; r1=y` · T1: `y=1; r2=x` | r1=0, r2=0 is forbidden only with a full barrier (`DMB ISH`) or seq_cst between the store and the load, on both sides |

x86 (TSO) forbids the message-passing reordering but allows store buffering. That is why code with only
compiler barriers "works" on x86 and fails on Arm.

## The three barriers

| Barrier | What it does | Typical uses |
|---|---|---|
| **DMB** (data memory barrier) | orders memory accesses before it against those after it, as seen by observers in the given domain | SMP ordering between cores; ordering DMA-memory writes |
| **DSB** (data synchronisation barrier) | waits until preceding memory accesses (and cache/TLB maintenance) **complete** | after cache maintenance or TLB invalidation; before `WFI`; before a side effect that depends on a device having seen a write |
| **ISB** (instruction synchronisation barrier) | flushes the pipeline so later instructions are fetched again and see new context | after writing system registers (SCTLR, VBAR, the MPU or MMU enable); after loading code to run |

The DMB and DSB options select the **shareability domain** and the **access types**:

- `ISH`: inner shareable, the CPUs in the cluster or system.
- `OSH`: outer shareable, which includes DMA-capable masters.
- `SY`: the full system.
- `LD`/`ST` suffixes order only loads or only stores (for example `DMB ISHST`).

How Linux maps its barriers on arm64 (from `arch/arm64/include/asm/barrier.h`, v6.17):

| Linux | arm64 |
|---|---|
| `smp_mb()` / `smp_rmb()` / `smp_wmb()` | `dmb ish` / `dmb ishld` / `dmb ishst` |
| `dma_mb()` / `dma_rmb()` / `dma_wmb()` | `dmb osh` / `dmb oshld` / `dmb oshst` |
| `mb()` / `rmb()` / `wmb()` | `dsb sy` / `dsb ld` / `dsb st` |
| `smp_store_release()` / `smp_load_acquire()` | `stlr` / `ldar` |
| `writel()` | `dma_wmb()` (that is, `dmb oshst`), then the store |
| `writel_relaxed()` | just the store |

On Cortex-M, CMSIS exposes `__DMB()`, `__DSB()` and `__ISB()`. The canonical sequence after enabling the
MPU is `__DSB(); __ISB();`, and `__DSB()` goes before `__WFI()` so outstanding writes finish before sleep.

## A descriptor ring: ordering between CPU, memory and device

This was compile-checked as a kernel module against the 6.17 headers:

```c
struct tx_desc {
	__le64 addr;
	__le32 len;
	__le32 flags;            /* bit 31: OWN — 1 means the device owns the descriptor */
};
#define DESC_OWN	BIT(31)

static void ring_post(struct tx_desc *d, void __iomem *doorbell,
		      dma_addr_t buf, u32 len, u32 tail)
{
	d->addr = cpu_to_le64(buf);
	d->len  = cpu_to_le32(len);
	dma_wmb();                         /* descriptor body before the OWN bit */
	d->flags = cpu_to_le32(DESC_OWN);
	writel(tail, doorbell);            /* writel orders all prior DMA-memory writes before the MMIO write */
}

static bool ring_reap(struct tx_desc *d, u32 *len)
{
	if (le32_to_cpu(READ_ONCE(d->flags)) & DESC_OWN)
		return false;              /* device still owns it */
	dma_rmb();                         /* read OWN before the rest of the descriptor */
	*len = le32_to_cpu(d->len);
	return true;
}
```

Three orderings are needed: body before OWN (`dma_wmb`), all descriptor writes before the doorbell
(inside `writel`), and OWN before the body on the read side (`dma_rmb`). Remove any one, and on a weakly
ordered SoC the device can fetch a half-written descriptor, or the driver can read a stale length.
`dma_*` barriers are cheaper than `wmb()`/`rmb()` because they order memory without waiting for
completion. This only works for **coherent** descriptor memory (`dma_alloc_coherent`). For streaming
buffers the DMA API's sync calls do the cache maintenance.

## Debug this

*A network driver works on an x86 test server. On an Arm64 board, under load, the NIC occasionally
transmits a frame of the previous descriptor's length. The driver writes `len`, then `flags = OWN`, then
`writel_relaxed(tail, doorbell)`. There is no barrier.*

Diagnosis: two missing orderings. Without `dma_wmb()`, the NIC can observe OWN before the new `len`.
`writel_relaxed()` also does not order the earlier descriptor writes before the doorbell. x86's TSO model
and strongly ordered MMIO hide both problems. Fix: add `dma_wmb()` before setting OWN, and use `writel()`
for the doorbell, or keep `writel_relaxed()` and add an explicit `wmb()` before it if profiling justifies
it. Verify under heavy load and multiple queues. Weak-ordering bugs scale with traffic.

## Interview answer

> **"What's the difference between DMB, DSB and ISB?"**
> "DMB orders memory accesses: everything before it is observed before everything after it, within the
> shareability domain I choose, ISH for other CPUs and OSH when DMA masters are involved. DSB is stronger:
> it waits for earlier accesses and maintenance operations to complete, so I need it after cache or TLB
> maintenance, before WFI, or before relying on a device having seen a write. ISB flushes the pipeline so
> later instructions see changed context, for example after enabling the MMU or MPU or changing VBAR. In
> Linux I rarely write them directly: `smp_*` barriers are DMB ISH, `dma_wmb()` is DMB OSHST, and
> `writel()` includes the ordering a doorbell needs. For CPU-to-CPU publication I prefer
> `smp_store_release` and `smp_load_acquire`, which become STLR and LDAR."

## References

- Arm Architecture Reference Manual for A-profile (DDI 0487), chapter B2 "The AArch64 Application Level
  Memory Model".
- Linux kernel `arch/arm64/include/asm/barrier.h`, `arch/arm64/include/asm/io.h`,
  `Documentation/memory-barriers.txt` (v6.17).
- D. Sorin, M. Hill, D. Wood, *A Primer on Memory Consistency and Cache Coherence* (Morgan & Claypool,
  2nd ed. 2020).
- Arm AMBA 5 CHI Architecture Specification (IHI 0050): home nodes and snoop filters.
