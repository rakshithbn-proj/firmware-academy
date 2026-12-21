## Every address is a virtual address

On a Cortex-A processor running Linux, the addresses your code uses are **virtual**. The
**MMU** (memory management unit) translates each one into a **physical** address on the bus, using
translation tables the kernel builds in memory. This gives the OS:

- **Isolation**: each process has its own address space, and cannot see or corrupt another's.
- **Protection**: every page carries permissions (read, write, execute, user or kernel only).
- **Flexibility**: physical memory can be scattered, shared between processes, loaded on demand or
  backed by files, while each program sees a tidy contiguous range.
- **Attributes**: each mapping says how the memory behaves: cached RAM, or device registers that must
  be accessed exactly as written.

The last point is the one firmware and driver engineers trip over most often.

## A translation table walk

On AArch64 with the common **4 KB granule** and 48-bit virtual addresses, translation uses up to four
levels of tables. Each level is indexed by 9 bits of the virtual address, and the last 12 bits are
the offset inside the 4 KB page:

```text
 47        39 38        30 29        21 20        12 11           0
┌────────────┬────────────┬────────────┬────────────┬──────────────┐
│ L0 index   │ L1 index   │ L2 index   │ L3 index   │ page offset  │
└────────────┴────────────┴────────────┴────────────┴──────────────┘
  TTBRn_EL1 → L0 table → L1 table → L2 table → L3 table → physical page + offset
```

```c
/* AArch64, 4 KB granule, 48-bit virtual addresses: 9 index bits per level. */
typedef struct { unsigned l0, l1, l2, l3; unsigned offset; } va_split_t;

static va_split_t va_split(uint64_t va)
{
    va_split_t s = {
        .l0     = (unsigned)((va >> 39) & 0x1FF),
        .l1     = (unsigned)((va >> 30) & 0x1FF),
        .l2     = (unsigned)((va >> 21) & 0x1FF),
        .l3     = (unsigned)((va >> 12) & 0x1FF),
        .offset = (unsigned)(va & 0xFFF),
    };
    return s;
}
/* va_split(0x0000007FB2C4D123) -> L0 0, L1 510, L2 406, L3 77, offset 0x123 */
```

The walk:

1. A base register holds the physical address of the level-0 table. `TTBR0_EL1` covers the low half
   of the address space (user processes, switched on every context switch). `TTBR1_EL1` covers the
   high half (the kernel, shared by all processes).
2. The L0 index selects an entry that points to an L1 table, and so on down.
3. The L3 entry holds the physical page address and its attributes. Add the offset: done.

An entry at L1 or L2 can also be a **block** descriptor that maps a large region directly: 1 GB at L1,
2 MB at L2. The kernel maps its own memory with large blocks where it can, because fewer levels mean
faster walks and fewer TLB entries.

An entry marked invalid causes a **translation fault**. In Linux that becomes a page fault: either
the kernel fixes it (loads the page from disk, allocates memory on first touch, copies a
copy-on-write page) or it sends the process `SIGSEGV`.

## The TLB

Walking four tables for every load and store would make the processor unusably slow. The **TLB**
(translation lookaside buffer) caches recent translations. A hit costs nothing extra; a miss
triggers a hardware table walk, which itself goes through the data caches.

- Each TLB entry can be tagged with an **ASID** (address space ID), so the entries of several
  processes coexist and a context switch does not need to flush the TLB.
- When software changes a table entry, stale copies may remain in the TLB. The kernel must
  invalidate them (the `TLBI` instruction) followed by `DSB` and `ISB` barriers before relying on the
  new mapping. Forgetting this gives bugs that appear and disappear with cache and TLB pressure.

## Two-stage translation

With virtualisation (a hypervisor running at EL2), there are **two** stages:

- **Stage 1**, controlled by the guest OS: virtual address → **intermediate physical address** (IPA).
  The guest believes the IPA is physical.
- **Stage 2**, controlled by the hypervisor (base register `VTTBR_EL2`): IPA → real physical address.

The guest manages its own page tables without knowing where its memory really is, and cannot reach
memory the hypervisor did not give it. The cost: every stage-1 table access is itself an IPA that
needs a stage-2 walk. With four levels in each stage, a full miss can take up to 24 memory accesses.
The TLB caches the combined VA → PA result, which is why TLB hit rates matter so much for virtual
machines.

## Normal and Device memory

Each mapping carries a memory type, chosen through the `MAIR_EL1` register and an index in the
descriptor:

**Normal memory** (RAM) lets the processor do everything that makes it fast: cache the data, read
ahead speculatively, reorder accesses, and merge several small writes into one.

For **peripheral registers** each of those optimisations is a bug:

- A speculative read of a UART receive register pops a byte nobody asked for.
- Merging two writes to a command register loses one command.
- Reordering a "write data" and a "go" register write starts the operation with the wrong data.
- Caching a status register means polling a stale copy forever.

So peripherals are mapped as **Device** memory, which forbids speculative access and caching. Device
types are named by three properties:

| Type | Gathering (merging) | Reordering | Early write acknowledgement |
|---|---|---|---|
| Device-nGnRnE | No | No | No: the write completes only at the device |
| Device-nGnRE | No | No | Allowed: an interconnect buffer may acknowledge |
| Device-nGRE | No | Allowed | Allowed |
| Device-GRE | Allowed | Allowed | Allowed |

Linux maps ordinary peripheral registers as Device-nGnRE. On Cortex-M the same concepts appear in
simpler form: the default memory map already makes the peripheral region Device and execute-never.

Also note that Device memory does not mean "no buffering". With early write acknowledgement, a write
can be reported complete before it reaches the peripheral. If an operation must have reached the
device (before checking a status bit, say), read back from the same device.

## How a Linux driver maps registers

A driver never uses a physical address directly. It asks the kernel to create a Device mapping with
`ioremap()`, usually through a helper that takes the address range from the device tree's `reg`
property:

```c
static int mydev_probe(struct platform_device *pdev)
{
    void __iomem *base = devm_platform_ioremap_resource(pdev, 0);  /* 'reg' entry 0 from the device tree */
    if (IS_ERR(base))
        return PTR_ERR(base);

    u32 id = readl(base + MYDEV_ID);          /* accessors, never a plain pointer dereference */
    writel(MYDEV_CTRL_ENABLE, base + MYDEV_CTRL);
    return 0;
}
```

- `__iomem` marks the pointer as an I/O address, so the `sparse` checker complains if it is
  dereferenced directly.
- `readl` and `writel` perform exactly one access of the right width, with the barriers needed to
  order it against normal memory accesses (DMA buffers, for example). The `_relaxed` variants omit
  those barriers for hot paths where ordering is handled another way.
- The `devm_` prefix means the mapping is released automatically when the driver detaches.

From user space, mapping `/dev/mem` gives raw access to physical addresses. It is handy for board
bring-up, dangerous in production (many kernels restrict it), and no substitute for a driver.

## DMA addresses are different again

A device doing DMA does not go through the CPU's MMU. It uses bus addresses, which may be physical
addresses or go through an **IOMMU** (SMMU on Arm) with its own translation tables. That is why the
Linux DMA API returns two values: a CPU virtual address for the driver and a `dma_addr_t` to program
into the device. Handing a CPU virtual address to a DMA engine is a classic bug: the device writes to
whatever physical memory happens to have that number.

## References

- Arm, *Arm Architecture Reference Manual for A-profile architecture* (DDI 0487), chapter "The AArch64 Virtual Memory System Architecture".
- Linux kernel `Documentation/arch/arm64/memory.rst` and `Documentation/core-api/dma-api-howto.rst` (CPU, bus and DMA addresses).
- Arm, *Learn the architecture — AArch64 memory management* (developer.arm.com).
