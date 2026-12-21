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

### A worked address split

A Cortex-M7 with a 16 KB, 4-way data cache and 32-byte lines has 16384 / (32 × 4) = **128 sets**. An
address then splits into 5 offset bits, 7 index bits and a 20-bit tag:

```text
address 0x2001_1234
offset = addr & 0x1F         = 0x14   (byte 20 within the line)
index  = (addr >> 5) & 0x7F  = 17     (set 17)
tag    = addr >> 12          = 0x20011
```

The useful consequence: addresses that differ by a multiple of 128 × 32 = **4 KB** land in the same
set. Five buffers at `0x2001_0000`, `0x2001_1000`, … `0x2001_4000` all map to set 0, which has four
ways, so code that walks all five in a loop evicts its own data on every pass (**conflict misses**),
while the rest of the cache sits idle. If a loop over several arrays is mysteriously slow, check their
addresses modulo the way size, and offset one of them by a line or two.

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

On a Cortex-M7 that is `SCB_CleanDCache_by_Addr()` / `SCB_InvalidateDCache_by_Addr()` (the
calls in place are in [Direct Memory Access](/lessons/dma#dma-and-caches-on-cortex-m7)). The buffer must be
**aligned to and sized in whole cache lines**. Invalidating a line that also holds an unrelated variable
silently throws away that variable's latest value.

```c
/* 32-byte aligned and padded: owns its cache lines exclusively */
static uint8_t rx_buf[512] __attribute__((aligned(32)));
```

### The alternative: make DMA memory non-cacheable

Maintenance on every transfer is easy to forget on one path. For small, frequently used buffers such
as descriptor rings, it is often simpler to put all DMA memory in one region and mark it non-cacheable
with the MPU. Built against CMSIS `mpu_armv7.h` for a Cortex-M7:

```c
/* Linker places .dma_buffers in a 16 KB block aligned to 16 KB (an MPU region must be
 * naturally aligned to its size). */
extern uint8_t __dma_start[];

void mpu_dma_region_uncached(void)
{
    ARM_MPU_Disable();
    ARM_MPU_SetRegion(
        ARM_MPU_RBAR(0, (uint32_t)__dma_start),           /* region 0 at the DMA block    */
        ARM_MPU_RASR(1,                                    /* XN: never execute from it    */
                     ARM_MPU_AP_FULL,                      /* read/write, any privilege    */
                     1, 0, 0, 0,                           /* TEX=1, S=0, C=0, B=0: Normal, non-cacheable */
                     0,                                    /* no subregions disabled       */
                     ARM_MPU_REGION_SIZE_16KB));
    ARM_MPU_Enable(MPU_CTRL_PRIVDEFENA_Msk);               /* default map for everything else */
}
```

The trade-off is speed: every CPU access to that region goes to RAM. That is right for descriptors
and small control blocks; for large payload buffers the CPU reads many times, cacheable memory with
maintenance is usually faster. Some parts also have memory outside the cache (TCM), but check which
DMA masters can reach it.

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

## Debug this

> A Cortex-M7 Ethernet driver passes every test. In the field, about one frame in 10 000 arrives with
> the first 32 bytes of the previous frame. Separately, a statistics counter declared next to the
> receive buffer occasionally jumps backwards.

1. **"Exactly one line of old data" is a cache signature.** 32 bytes is the line size. A DMA bug
   would corrupt arbitrary lengths; a cache bug corrupts whole lines.
2. **Check the maintenance on the receive path.** The driver invalidates after the DMA completes, but
   not before starting it. A dirty line left from the CPU's last read-modify-write of a header can be
   evicted while the DMA is writing, overwriting the new data with old.
3. **Check alignment.** `rx_buf` was declared `uint8_t rx_buf[1524]`: neither 32-byte aligned nor a
   whole number of lines. Its last line also holds `rx_frames`, the counter. Each invalidate throws
   away the counter's latest increment if it was still only in the cache. That is the counter going
   backwards.
4. **Fix:** align and pad the buffer (`aligned(32)`, size rounded up to 1536), invalidate both before
   and after the transfer, and add `_Static_assert`s for the alignment and size. Or move the
   descriptors and buffers to an MPU region marked non-cacheable, as above.
5. **Test it under load:** the bug needs a cache eviction at the wrong moment, so a test that only
   sends frames on an idle system will never see it. Run reception while another task streams through
   a large array to force evictions.

## Interview answer

> **"Your DMA receive buffer sometimes contains stale data on a Cortex-M7. What is going on?"**
>
> The data cache is not coherent with the DMA engine. When the DMA writes RAM, the CPU can still read
> old copies from its cache, and a dirty line evicted during the transfer can overwrite the new data.
> So I invalidate the buffer before starting the transfer and again before the CPU reads it, and I
> clean before any transfer the device reads. Maintenance works on whole 32-byte lines, so the buffer
> must be aligned and padded to lines, or an invalidate destroys a neighbouring variable. For
> descriptors I would rather mark a region non-cacheable with the MPU. On larger SoCs with I/O
> coherency the hardware snoops instead, and in Linux the DMA API does all of this for you.

## Checklist

- Is this memory cacheable? Is the other master coherent?
- Clean before a device reads; invalidate before *and* after a device writes.
- Align and size DMA buffers to cache lines.
- Use the OS's DMA API rather than hand-written maintenance whenever one exists.

## References

- Arm, *Arm Architecture Reference Manual for A-profile architecture* (DDI 0487), chapters on caches and cache maintenance instructions.
- Arm, *AMBA AXI and ACE Protocol Specification* (IHI 0022), on hardware coherency.
- Linux kernel `Documentation/core-api/dma-api-howto.rst` (streaming mappings and cache maintenance).
