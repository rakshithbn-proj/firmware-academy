## The idea

Each process sees a private virtual address space described by an `mm_struct`: a page-table root plus a
set of **VMAs** (`struct vm_area_struct`, `include/linux/mm_types.h`). Each VMA covers a range with
uniform properties: the text segment, the heap, a thread stack, an `mmap`ed file, a driver's register
mapping. Creating a VMA does **not** allocate memory. Physical pages arrive on demand, at the first
access, through a **page fault**.

Underneath, physical memory is managed in **pages** (usually 4 KiB) by the **buddy allocator**, small
objects are carved from pages by the **slab allocator** (SLUB), and file data is cached in the **page
cache**. When memory runs short, **reclaim** frees pages, and if that fails the **OOM killer** chooses a
victim.

## Why it matters

- **Latency**: a first-touch page fault costs microseconds. A real-time thread that touches a fresh
  buffer in its loop misses its deadline.
- **Embedded memory budgets**: with no swap, anonymous memory can't be reclaimed, so a leak ends with the
  OOM killer, perhaps killing the wrong process.
- **Drivers**: `mmap` handlers, `vm_insert_page`, `remap_pfn_range`, `get_user_pages` / `pin_user_pages`
  for DMA, and GPU drivers' fault handlers all plug into this machinery.
- **Interviews**: "what happens when a process touches a malloc'd page for the first time?" is a standard
  kernel question.

## The page-fault path (arm64, v6.17)

1. The MMU finds no valid translation and raises a data abort. `ESR_EL1` holds the cause and `FAR_EL1` the
   address.
2. `do_page_fault()` (`arch/arm64/mm/fault.c`) first tries `lock_vma_under_rcu()`, a per-VMA lock that
   avoids the process-wide `mmap_lock` on the fast path, and finds the VMA.
3. No VMA, or the wrong permission → `SIGSEGV` for user space, or an oops (unless an exception-table fixup
   applies, as in `copy_from_user`) for kernel code.
4. Otherwise `handle_mm_fault()` → `__handle_mm_fault()` (`mm/memory.c`) allocates any missing
   page-table levels, then `handle_pte_fault()` dispatches:
   - `do_anonymous_page()`: first touch of anonymous memory. Get a zeroed page and map it.
   - `do_fault()`: file-backed. Find the page in the page cache, or read it from storage (a *major*
     fault).
   - `do_wp_page()`: write to a copy-on-write page after `fork()`. Copy it, or reuse it if this is now
     the only user.
5. The PTE is installed, the faulting instruction is restarted, and the program never notices.

| Fault type | Cause | Typical cost |
|---|---|---|
| Minor | page already in memory (zero page, page cache, COW) | ~1 µs (allocate, zero, map) |
| Major | page must be read from storage | 100 µs (NVMe) to ms (eMMC, SD) |
| Invalid | no VMA or bad permission | signal or oops |

## Measured: the cost of first touch

Touch each 4 KiB page of a 256 MiB anonymous mapping, twice:

```c
#define SZ (256ul << 20)                       /* 256 MiB */
static void touch(volatile char *p, size_t len) {
    for (size_t off = 0; off < len; off += 4096)
        p[off] = 1;                            /* one write per 4 KiB page */
}
```

Results on the course VM (fault counts from `getrusage`):

```text
4 KiB pages            first touch:  65539 faults,   95.0 ms   second touch: 0 faults
MADV_HUGEPAGE          first touch:    128 faults,   52.0 ms   second touch: 0 faults
MAP_POPULATE           first touch:      0 faults,    2.1 ms   second touch: 0 faults
```

- With 4 KiB pages: 65,536 faults, one per page, at about **1.4 µs** each.
- With **transparent huge pages**: 128 faults, one per 2 MiB, so 512× fewer faults and fewer TLB misses
  afterwards. The remaining time is zeroing memory.
- With `MAP_POPULATE` the cost moves into `mmap()` itself, before the time-critical code runs. Real-time
  applications do the same with `mlockall(MCL_CURRENT | MCL_FUTURE)` plus pre-touching their stacks and
  buffers.

## Physical allocators

| Allocator | Granularity | API | Notes |
|---|---|---|---|
| Buddy (`mm/page_alloc.c`) | 2^order pages | `alloc_pages()`, `__get_free_pages()` | splits and merges power-of-two blocks; per-zone, per-node; per-CPU page lists for order-0 speed |
| SLUB (`mm/slub.c`) | objects | `kmalloc()`, `kmem_cache_alloc()` | per-CPU slabs make the fast path lock-free; dedicated caches for hot structures |
| vmalloc | pages, virtually contiguous | `vmalloc()`, `kvmalloc()` | not physically contiguous: not for DMA without scatter-gather |
| CMA | large contiguous regions | via `dma_alloc_coherent()` | reserved area lent to movable pages until a driver needs it |

**Fragmentation** is the embedded problem. After weeks of uptime, an order-4 (64 KiB) physically
contiguous allocation can fail although plenty of memory is free. Remedies: allocate large buffers at
probe time, use CMA, use scatter-gather, or use `kvmalloc()` when contiguity isn't required. Memory
compaction (moving movable pages) helps, at a latency cost.

**Background:** which allocation function a driver should call, the GFP flags, and how to get large contiguous buffers from CMA are in [Memory Management for Driver Writers](/lessons/memory-for-drivers). This section is about the allocators themselves.

## Reclaim and the OOM killer

Each zone has watermarks. Below *low*, the `kswapd` thread (`mm/vmscan.c`) wakes and reclaims in the
background. Below *min*, the allocating task does **direct reclaim** itself, which is a latency spike in
whatever code happened to allocate. Reclaimable memory is mainly:

- **clean page-cache pages**: just drop them;
- **dirty page-cache pages**: write back first;
- **anonymous pages**: only if there is swap or zram;
- **slab caches** with shrinkers (dentries, inodes).

With no swap, anonymous memory is pinned. If reclaim makes no progress, `oom_kill_process()`
(`mm/oom_kill.c`) kills the task with the highest `oom_badness()` score, which is roughly its memory
footprint adjusted by `oom_score_adj`. Embedded systems should set `oom_score_adj = -1000` for critical
daemons, cap others with cgroup v2 `memory.max`, and watch **PSI** (`/proc/pressure/memory`) to act
before the OOM killer does.

## Debug this

*An embedded Linux gateway with 512 MiB RAM and no swap runs fine for 10 days. Then the video-capture
driver's `dma_alloc_coherent()` of 4 MiB starts failing, although `free` reports 180 MiB available.*

Diagnosis: physical fragmentation. "Available" is mostly page cache scattered across memory, and there is
no free 4 MiB contiguous block. Check `/proc/buddyinfo`: the high-order columns will be near zero. Fixes,
best first: reserve a CMA region in the device tree sized for the capture buffers (`linux,cma`), so
contiguous memory is guaranteed. Allocate buffers once at probe and reuse them. Or use a scatter-gather
capable path. Dropping caches or forcing compaction only hides the problem.

## Interview answer

> **"What happens the first time a process writes to memory it just malloc'd?"**
> "malloc for a large size calls mmap, which only creates a VMA, so no physical memory exists yet. The
> first write faults: on arm64, `do_page_fault` finds the VMA, now usually under a per-VMA lock rather
> than `mmap_lock`, and `handle_mm_fault` reaches `do_anonymous_page`, which takes a zeroed page from the
> buddy allocator, installs the PTE and restarts the instruction. That's a minor fault, around a
> microsecond. I measured 65,536 faults for 256 MiB of 4 KiB pages, against 128 with transparent huge
> pages. For real-time code I pre-fault with `mlockall` and touch buffers at start-up. For drivers, the
> follow-ups are fragmentation, CMA for contiguous DMA buffers, and the OOM behaviour with no swap."

## References

- Linux v6.17: `arch/arm64/mm/fault.c`, `mm/memory.c`, `mm/page_alloc.c`, `mm/slub.c`, `mm/vmscan.c`,
  `mm/oom_kill.c`, `include/linux/mm_types.h`.
- Kernel docs: `Documentation/admin-guide/mm/transhuge.rst`; `Documentation/accounting/psi.rst`.
- M. Gorman, *Understanding the Linux Virtual Memory Manager* (2004): older, but the clearest account of
  the buddy allocator and reclaim concepts.
