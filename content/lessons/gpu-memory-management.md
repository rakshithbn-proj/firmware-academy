## Why a GPU has its own MMU

Early GPUs addressed memory physically, and the driver patched addresses into command buffers before
each submission. Modern GPUs give every context its own **GPU virtual address space**, translated by a
GPU MMU, for the same reasons CPUs have one:

- **Isolation.** A shader from one application cannot read another application's buffers, or the
  kernel's. Without this, any WebGL page could read the screen.
- **Flexibility.** A buffer can live in local video memory (VRAM), in system memory, or move between
  them, while keeping the same GPU address in the application's command buffers.
- **Sparse resources.** A huge texture or virtual allocation can reserve address space and back only
  the parts in use with memory (Vulkan sparse binding, CUDA virtual memory management).
- **Sharing.** With unified or shared virtual memory, a pointer means the same thing on the CPU and the
  GPU.

GPU address spaces are typically 48 or 49 bits wide, and the GPU MMU is separate from the CPU's MMU:
the GPU driver builds and maintains its page tables, in a format defined by each GPU.

## Memory the GPU can reach

| Memory | Where | Typical bandwidth to the GPU | Notes |
|---|---|---|---|
| VRAM (GDDR or HBM) | Next to a discrete GPU | Hundreds of GB/s to several TB/s | Fast, limited size; CPU reaches it through a PCIe BAR |
| System memory over PCIe | Host DRAM | About 32 GB/s per direction on PCIe 4.0 x16 | Pages must stay resident (pinned) while the GPU may use them |
| Shared system memory (integrated GPU) | The SoC's LPDDR or DDR | Shared with the CPU | One pool, but still translated by the GPU's MMU (or an IOMMU) |

Some quick arithmetic shows why placement matters: a GDDR6 interface of 256 bits at 16 Gb/s per pin
moves 256 × 16 / 8 = 512 GB/s; one HBM3 stack of 1024 bits at 6.4 Gb/s per pin moves about 819 GB/s;
PCIe 4.0 x16 carries 16 lanes × 16 GT/s × 128/130 / 8 ≈ 31.5 GB/s. A buffer read repeatedly by shaders
from system memory instead of VRAM can be an order of magnitude slower.

Historically the CPU could only see a 256 MB window of VRAM through the BAR. **Resizable BAR** lets the
whole of VRAM appear in the CPU's address space, so the driver can write directly into any buffer.

## GPU page tables

GPU page tables look much like a CPU's: a tree of tables indexed by slices of the virtual address, with
**page table entries** (PTEs) at the bottom. The top-level table's address is the context's **page
directory base**, loaded when the context runs. This model, compiled and tested on the host, walks a
4-level table the way an MMU does on a TLB miss:

```c
/* A made-up but typical format: 4 levels, 4 KB pages, 512 entries per table, 48-bit GPU VA. */
#define PTE_VALID	(1ull << 0)
#define PTE_WRITE	(1ull << 1)
#define PTE_SYSMEM	(1ull << 2)	/* aperture: 0 = VRAM, 1 = system memory over PCIe */
#define PTE_LEAF	(1ull << 3)	/* in a level-1 entry: maps a 2 MB page directly */
#define PTE_ADDR_MASK	0x0000FFFFFFFFF000ull

#define LEVELS		4
#define IDX(va, lvl)	(((va) >> (12 + 9 * (lvl))) & 0x1FF)	/* lvl 3 = top, 0 = last */

typedef uint64_t pte_t;

struct fault { uint64_t va; int level; bool write; };

/* Walk the tables as the GPU MMU would on a TLB miss. */
static bool gpu_translate(pte_t *root, uint64_t va, bool write, uint64_t *pa, pte_t *flags,
			  struct fault *f)
{
	pte_t *table = root;
	int lvl;

	for (lvl = LEVELS - 1; lvl >= 0; lvl--) {
		pte_t e = table[IDX(va, lvl)];

		if (!(e & PTE_VALID))
			break;					/* not mapped */
		if (lvl == 0 || (lvl == 1 && (e & PTE_LEAF))) {
			uint64_t page = lvl == 0 ? 0xFFFull : 0x1FFFFFull;	/* 4 KB or 2 MB */

			if (write && !(e & PTE_WRITE))
				break;				/* permission fault */
			*pa = (e & PTE_ADDR_MASK & ~page) | (va & page);
			*flags = e & ~PTE_ADDR_MASK;
			return true;
		}
		table = (pte_t *)(uintptr_t)(e & PTE_ADDR_MASK);	/* next-level table */
	}
	*f = (struct fault){ va, lvl, write };		/* reported through the fault buffer */
	return false;
}
```

What a real PTE carries, beyond the address and valid bit:

- **Aperture**: VRAM, system memory, or another GPU's memory (peer-to-peer). The same virtual address
  can be retargeted by rewriting this field when a page migrates.
- **Permissions**: read, write, and sometimes execute (for shader code).
- **Caching and coherence**: whether accesses to system memory snoop the CPU's caches over PCIe, and
  how the GPU's own caches treat the page.
- **Page size**: 4 KB, 64 KB, 2 MB and larger. Large pages cut the number of TLB entries and table
  levels needed, and drivers work hard to allocate VRAM in large contiguous chunks so they can use
  them. A 2 MB page in the model is a level-1 entry with `PTE_LEAF` set: the walk stops early and the
  low 21 bits of the address pass straight through.

## TLBs, VMIDs and invalidation

Walking four levels of tables in memory for every access would be far too slow, so the GPU MMU caches
translations in **TLBs**, often at several levels (per engine or shader core, then shared). Entries are
tagged with an address-space identifier (often called a **VMID**, like a CPU's ASID), so switching
between contexts does not require flushing the TLBs. There are only a few hardware VMIDs, so the
driver or firmware assigns them to active contexts and recycles them, flushing a VMID's entries before
reuse.

The TLB makes **unmapping** delicate. After the driver clears a PTE, the GPU may still hold the old
translation in a TLB and keep accessing the page. Memory must not be freed or reused until the GPU can
no longer reach it:

1. Clear or rewrite the PTEs.
2. Make the writes visible to the MMU (memory barrier; flush any GPU cache holding page-table lines).
3. Request a **TLB invalidation** for that VMID and address range, and **wait for the hardware to
   acknowledge** it.
4. Only then free the pages or hand them to another context.

Skipping the wait in step 3 creates a window where a shader can read memory that now belongs to
someone else, a security bug. Invalidations are slow compared with a memory write, so drivers batch
them and sometimes defer frees until a fence shows the context has stopped using the range.

## Page faults

When a walk finds no valid entry, or the access is not permitted, the MMU raises a **GPU page fault**.
What happens next depends on the hardware:

- **Fatal faults** (common on older GPUs, and still the default for most graphics work): the faulting
  context is stopped and reported, its fences complete with an error, and other contexts continue. The
  driver logs the faulting address and engine, which is the first clue when debugging a bad pointer in
  a shader or a buffer freed too early.
- **Recoverable (replayable) faults**: the GPU stalls the faulting work, writes a record into a **fault
  buffer** (address, access type, engine, VMID) and interrupts the host. The driver or firmware services
  the fault (allocates the page, migrates it, or fixes the mapping), updates the PTE, and tells the GPU
  to **replay** the access. This is what makes demand paging and unified memory possible on GPUs.

Servicing faults costs tens of microseconds or more each, so a workload that faults on every page runs
far slower than one whose memory is placed in advance.

**Going deeper:** how unified memory looks from the CUDA programmer's side, and what migration costs a kernel, is in [The GPU Memory Hierarchy and CUDA Fundamentals](/lessons/gpu-memory-hierarchy#unified-memory).

## Residency, eviction and migration

VRAM is limited, and applications can allocate more than fits. The kernel driver's memory manager (TTM,
for many Linux DRM drivers) decides what lives where:

- **Residency.** Before a job runs, every buffer it uses must be resident (in VRAM, or pinned in
  system memory and mapped). The UMD's list of buffers per submission tells the KMD what to make
  resident.
- **Eviction.** When VRAM is full, the memory manager picks idle buffers, waits on their fences to be
  sure no job still uses them, copies them to system memory with a **copy engine**, and rewrites their
  PTEs to point at the new location. The GPU virtual address stays the same, so command buffers that
  refer to them stay valid.
- **Migration on fault.** With unified memory (CUDA managed memory, OpenCL shared virtual memory, or
  Linux HMM, Heterogeneous Memory Management, which mirrors a process's CPU page tables for a device),
  pages start wherever they were allocated. A GPU fault on a page in system memory triggers a
  migration to VRAM; a later CPU access migrates it back. Both sides' page tables are updated and the
  other side's TLBs invalidated.

Migration policies matter:

- **Thrashing**: a page used alternately by CPU and GPU can bounce on every access. Drivers detect this
  and may map the page remotely (GPU reads system memory over PCIe) instead of moving it.
- **Prefetch hints** (for example `cudaMemPrefetchAsync`) move data in bulk before the kernel runs,
  avoiding thousands of individual faults.
- **Access counters** on some GPUs count remote accesses and migrate only pages that are hot.

## Where firmware fits

Firmware is involved at several points, depending on the GPU:

- Scheduler firmware loads the page directory base and VMID when it switches contexts, and performs or
  sequences TLB invalidations.
- Fault handling may start in firmware, which collects fault records and forwards them to the host
  driver, or handles simple cases itself.
- Security firmware may own the page tables for protected content (DRM-protected video), so that even
  the host kernel cannot map those buffers.
- Memory training and VRAM initialisation at boot, which come before any of this works, are firmware's
  job too.

## Common failures

- **GPU page fault at a small address**: a NULL GPU pointer in a shader or a missing buffer binding.
- **Fault at an address that used to be valid**: the buffer was freed or evicted while a job still used
  it; check fence handling before free.
- **Rare corruption after unmapping**: pages freed before the TLB invalidation completed.
- **Slow kernels with unified memory**: one fault per page; add prefetching or allocate in VRAM.
- **Poor performance with plenty of VRAM free**: a hot buffer placed in system memory, or fragmented VRAM
  forcing 4 KB pages instead of large ones.

## References

- Linux kernel `Documentation/gpu/drm-mm.rst` (GEM, TTM and DRM GPUVM).
- Linux kernel `Documentation/mm/hmm.rst`, *Heterogeneous Memory Management* (shared virtual memory and migration).
- PCI-SIG, *PCI Express Base Specification*, chapters on Address Translation Services (ATS) and Page Request Interface (PRI).
