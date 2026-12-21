## Why caches matter to firmware

DRAM is roughly 100× slower than the core. Caches hide that by keeping recently used memory close to
the CPU. Most of the time they are invisible, but firmware also talks to **other bus masters** (DMA
engines, GPUs, network controllers) that do not see the CPU's caches. Getting this wrong produces the
nastiest kind of bug: data that is *usually* right.

## How a cache is organised

- Memory moves in **cache lines**, typically 64 bytes on Cortex-A (32 bytes on Cortex-M7).
- A **set-associative** cache splits an address into *tag | index | offset*. The index picks a set; the
  line may live in any of that set's *ways* (for example 4-way); the tag identifies which memory it holds.
- Each line has valid and **dirty** bits. Dirty means "modified in cache, not yet written to memory".

**Write policies**

- **Write-back** (the normal choice for RAM): writes update the cache and mark the line dirty; memory is
  updated later, when the line is evicted or cleaned.
- **Write-through**: every write also goes to memory. Simpler coherency, more bus traffic.
- **Write-allocate**: a write miss loads the line into the cache first.

The memory type comes from the MMU or MPU attributes: *Normal* cacheable memory for RAM, *Device*
memory (never cached, no speculation) for peripheral registers.

## The three maintenance operations

| Operation | Effect | Used when |
|---|---|---|
| **Clean** | write dirty lines back to memory (they stay valid) | the CPU wrote data a DMA engine will **read** |
| **Invalidate** | discard lines without writing back | a DMA engine wrote data the CPU will **read** |
| **Clean + invalidate** | both | buffers used in both directions, or before handing memory to another owner |

On Arm they act on an address range "to the Point of Coherency" (PoC): the level where every master sees
the same data.

## DMA without hardware coherency

**CPU → device (transmit)**

1. The CPU fills the buffer, so the data may still sit in dirty cache lines.
2. **Clean** the buffer range.
3. Start the DMA. The device now reads the real data from memory.

**Device → CPU (receive)**

1. **Invalidate** (or clean+invalidate) the buffer before starting the DMA, so a later eviction of a stale
   dirty line can't overwrite the incoming data.
2. The DMA writes memory.
3. **Invalidate again** before the CPU reads, because speculative prefetches may have pulled stale lines
   back in during the transfer.

On a Cortex-M7 that is `SCB_CleanDCache_by_Addr()` / `SCB_InvalidateDCache_by_Addr()`. The buffer must be
**aligned to and sized in whole cache lines**. Invalidating a line that also holds an unrelated variable
silently throws away that variable's latest value.

```c
/* 32-byte aligned and padded: owns its cache lines exclusively */
static uint8_t rx_buf[512] __attribute__((aligned(32)));
```

In Linux, drivers never issue these instructions directly. The DMA API does it: `dma_map_single()`
cleans or invalidates according to the direction, and `dma_sync_single_for_cpu()` /
`dma_sync_single_for_device()` hand ownership back and forth. `dma_alloc_coherent()` returns memory
that needs no maintenance (often uncached).

## Hardware coherency

Larger SoCs keep caches coherent in hardware:

- **ACE** (AXI Coherency Extensions) and **CHI** (Coherent Hub Interface) protocols let caches
  **snoop** each other, so a read always sees the latest write.
- **I/O coherency** (ACE-Lite masters): a DMA engine's reads snoop CPU caches, and its writes invalidate
  them. The device has no cache of its own, but software maintenance is no longer needed.
- Interconnects such as Arm CCI and CMN implement this. In device tree, a coherent master is marked
  `dma-coherent;` so Linux skips the cache maintenance.

Coherency is not free: snoop traffic costs bandwidth and power. And **false sharing**, two cores
writing different variables in the same line, makes the line bounce between caches. Pad per-CPU
data to a line.

**Going deeper:** the protocol behind hardware coherency (MESI states, snooping versus directories) and the Arm barriers are in [Cache Coherence, MESI and Memory Barriers](/lessons/coherence-and-barriers). How to lay out data so caches work for you, including false sharing, is in [Cache-Aware Programming and False Sharing](/lessons/cache-aware-programming).

## Checklist

- Is this memory cacheable? Is the other master coherent?
- Clean before a device reads; invalidate before *and* after a device writes.
- Align and size DMA buffers to cache lines.
- Use the OS's DMA API rather than hand-written maintenance whenever one exists.

## References

- Arm, *Arm Architecture Reference Manual for A-profile architecture* (DDI 0487), chapters on caches and cache maintenance instructions.
- Arm, *AMBA AXI and ACE Protocol Specification* (IHI 0022), on hardware coherency.
- Linux kernel `Documentation/core-api/dma-api-howto.rst` (streaming mappings and cache maintenance).
