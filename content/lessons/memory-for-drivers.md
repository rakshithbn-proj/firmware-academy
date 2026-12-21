## Four kinds of address

Kernel code deals with several address spaces, and mixing them up causes some of the hardest driver
bugs. Keep them apart by type:

| Kind | C type | Where it comes from | Valid for |
|---|---|---|---|
| Kernel virtual (linear map) | `void *` | `kmalloc()`, page allocator | CPU access; `virt_to_phys()` works |
| Kernel virtual (vmalloc area) | `void *` | `vmalloc()`, `kvmalloc()` fallback | CPU access only; pages are scattered |
| I/O memory | `void __iomem *` | `ioremap()` and its managed forms | `readl()`/`writel()` only |
| Physical | `phys_addr_t` | resources, device tree `reg` | describing hardware; not dereferenceable |
| Bus / DMA | `dma_addr_t` | DMA API | giving to a device; not dereferenceable |

The DMA lesson covers `dma_addr_t`. This lesson covers choosing an allocator, mapping device registers
and the Contiguous Memory Allocator. The examples compile as a module against a 6.17 kernel.

## Choosing an allocator

```c
	one = kzalloc(sizeof(*one), GFP_KERNEL);		/* small object, may sleep */
	table = kcalloc(n, sizeof(*table), GFP_KERNEL);		/* n * size with overflow check */
	big = kvmalloc_array(n, SZ_4K, GFP_KERNEL);		/* falls back to vmalloc if large */
	pages = __get_free_pages(GFP_KERNEL, 2);		/* 2^2 = 4 contiguous pages */
	obj = kmem_cache_alloc(sample_cache, GFP_KERNEL);	/* from a dedicated slab cache */
```

```c
	kmem_cache_free(sample_cache, obj);			/* each pairs with its own free */
	free_pages(pages, 2);
	kvfree(big);
	kfree(table);
	kfree(one);
```

| Allocator | Memory | Use for | Notes |
|---|---|---|---|
| `kmalloc()` / `kzalloc()` | Physically contiguous, from slab caches | Most driver structures and small buffers | Sizes round up to a bucket (64, 96, 128, 192, 256 … bytes); see `/proc/slabinfo` |
| `kcalloc()`, `kmalloc_array()` | Same | Arrays | Fail cleanly if `n × size` overflows instead of allocating too little |
| `devm_kzalloc()` | Same, freed at unbind | Per-device state in probe | The usual choice in probe |
| `kmem_cache_create()` + `kmem_cache_alloc()` | Slab cache of one object size | Many objects of the same type, allocated often | Less waste, its own line in `/proc/slabinfo` |
| `alloc_pages()`, `__get_free_pages()` | 2^order contiguous pages | Page-sized buffers, ring buffers | Large orders fail on a fragmented system |
| `vmalloc()` | Virtually contiguous, physically scattered | Large buffers only the CPU touches (firmware images, tables) | Not usable for DMA; slower to allocate; may sleep |
| `kvmalloc()` | Tries `kmalloc()`, falls back to `vmalloc()` | Large CPU-only buffers whose size varies | Free with `kvfree()` |
| `dma_alloc_coherent()` | DMA-able, possibly from CMA | Buffers a device accesses | See the DMA lesson |

Practical rules:

- **Contiguity is the expensive property.** `kmalloc()` returns physically contiguous memory and can
  reach a few megabytes (4 MB with typical configurations), but large contiguous requests fail more
  often as memory fragments. If only the CPU uses the buffer, use `kvmalloc()` and stop worrying.
- **A device needs either contiguous memory or an IOMMU.** Never give it `vmalloc()` memory, and never
  give it a physical address you computed yourself: use the DMA API, which knows about IOMMUs and
  bounce buffers.
- **Free with the matching function**: `kfree()` for kmalloc memory, `vfree()` for vmalloc,
  `kvfree()` for kvmalloc, `free_pages()` with the same order. `kfree(NULL)` is a no-op, which keeps
  error paths simple.

### GFP flags: can this allocation sleep?

The flags say what the allocator may do to find memory:

| Flag | May sleep | Use in |
|---|---|---|
| `GFP_KERNEL` | Yes: may reclaim memory, write back pages, wait | Process context: probe, `open()`, `ioctl()`, work items, threaded IRQs |
| `GFP_ATOMIC` | No; may dip into emergency reserves | Hard IRQ handlers, softirqs, code holding a spinlock |
| `GFP_NOWAIT` | No, and no reserves | Opportunistic allocations with a fallback |
| `GFP_DMA`, `GFP_DMA32` | Modifiers | Legacy: memory below 16 MB / 4 GB. Prefer setting a DMA mask |

```c
static irqreturn_t mem_irq(int irq, void *data)
{
	struct sample *s = kmalloc(sizeof(*s), GFP_ATOMIC);	/* cannot sleep here */

	if (!s)
		return IRQ_HANDLED;	/* atomic allocations fail more often: handle it */
	kfree(s);
	return IRQ_HANDLED;
}
```

`GFP_KERNEL` in atomic context triggers "sleeping function called from invalid context" when
`CONFIG_DEBUG_ATOMIC_SLEEP` is enabled, and can deadlock without it. Better than `GFP_ATOMIC` is not
allocating in atomic context at all: preallocate in probe, or move the work to a threaded handler.

**Going deeper:** how these allocators work underneath (the buddy allocator, SLUB, reclaim and the OOM killer) is in [Linux Virtual Memory: Page Faults, Allocators and Reclaim](/lessons/linux-virtual-memory#physical-allocators).

## Mapping device registers

Peripheral registers sit at physical addresses. The kernel cannot dereference those directly; it maps
them into the kernel's virtual space with device memory attributes (uncached, not reordered or merged)
using `ioremap()`. In a platform driver the managed helper does the request and the mapping together:

```c
	base = devm_platform_ioremap_resource(pdev, 0);	/* request + ioremap, managed */
	if (IS_ERR(base))
		return PTR_ERR(base);
```

The result is a `void __iomem *`. The `__iomem` annotation makes the `sparse` checker (`make C=1`)
complain if code dereferences it directly. Always use the accessors:

```c
static int mem_hw_init(struct device *dev, void __iomem *base)
{
	u32 status;
	int ret;

	writel(CTRL_RESET, base + CTRL);
	readl(base + CTRL);			/* read back: the posted write has reached the device */
	udelay(10);
	writel(CTRL_EN, base + CTRL);

	ret = readl_poll_timeout(base + STATUS, status, status & STATUS_READY, 10, 10000);
	if (ret)
		return dev_err_probe(dev, ret, "not ready, status 0x%08x\n", status);
	return 0;
}
```

Why accessors instead of a `volatile u32 *` as on a microcontroller:

- **Byte order.** `readl()`/`writel()` access little-endian 32-bit registers on any CPU; `ioread32be()`
  and `iowrite32be()` exist for big-endian blocks. `readb`/`readw`/`readq` cover other widths.
- **Ordering with DMA.** `writel()` includes the barrier that makes earlier writes to normal memory
  (such as a DMA descriptor) visible before the register write that starts the device. `readl()`
  orders the register read before later reads of DMA memory.
- **Posted writes.** A write can be buffered in the interconnect and reach the device later. If timing
  matters, such as holding a reset for 10 µs, read a register from the same device back first, so the
  delay starts after the write has arrived.
- **Polling helpers.** `readl_poll_timeout()` (sleeping) and `readl_poll_timeout_atomic()` (busy-wait)
  replace hand-written loops and always have a timeout.

The `_relaxed` variants drop the barriers against normal memory. Accesses to the same device stay in
program order, so they suit bursts of register writes that do not involve DMA:

```c
static void mem_fill_fifo(void __iomem *base, const u32 *buf, int n)
{
	int i;

	/* Many writes in a row with no DMA involved: the relaxed accessors skip the barriers. */
	for (i = 0; i < n; i++)
		writel_relaxed(buf[i], base + DATA);
	wmb();					/* if later code depends on these writes being done */
}
```

When not using the platform helper, the pieces are `devm_request_mem_region()` (claims the range, so
two drivers cannot map the same registers by mistake) and `devm_ioremap()`. Registers shared between
drivers, such as a system controller, are better exposed through a syscon regmap than mapped twice.

## Large contiguous buffers and CMA

Some devices need large **physically contiguous** buffers and have no IOMMU to stitch scattered pages
together: camera capture, display scanout, video codecs on many SoCs. A single 1920 × 1080 frame at 4
bytes per pixel is about 8 MB, larger than the buddy allocator's biggest block, and after a few hours of
uptime even much smaller contiguous allocations can fail.

The old answer was to reserve memory at boot for each such device, wasting it whenever the device was
idle. The **Contiguous Memory Allocator (CMA)** reserves a region at boot but **lends it to the rest of
the system for movable pages** (page cache, user-space anonymous memory). When a driver asks for a
contiguous buffer, CMA migrates those pages elsewhere and hands over the range. Drivers do not call CMA
directly: `dma_alloc_coherent()` and related calls use it for large allocations when the device has no
IOMMU.

```c
	/* Use the reserved region named by this node's "memory-region" for DMA allocations. */
	ret = of_reserved_mem_device_init(dev);
	if (ret && ret != -ENODEV)
		return ret;

	buf = dma_alloc_coherent(dev, SZ_8M, &dma, GFP_KERNEL);	/* CMA backs large requests */
	if (!buf)
		return -ENOMEM;
	dma_free_coherent(dev, SZ_8M, buf, dma);
	of_reserved_mem_device_release(dev);
```

`of_reserved_mem_device_init()` returns `-ENODEV` when the node has no `memory-region`, and the device
then uses the default CMA area. (The example allocates and frees at once to keep it short; a real
driver keeps the buffer and calls `of_reserved_mem_device_release()` in its remove path.)

CMA regions are configured with the `cma=` kernel parameter (for example `cma=256M`),
`CONFIG_CMA_SIZE_MBYTES`, or the device tree. The device tree can also give one device its own pool, and
carve out memory that Linux must never touch:

```dts
reserved-memory {
	#address-cells = <2>;
	#size-cells = <2>;
	ranges;

	linux,cma {
		compatible = "shared-dma-pool";
		reusable;			/* lent to movable pages while unused: this is CMA */
		size = <0 0x10000000>;		/* 256 MB, placed by the kernel */
		linux,cma-default;
	};

	video_pool: video@b0000000 {
		compatible = "shared-dma-pool";
		reusable;
		reg = <0 0xb0000000 0 0x4000000>;	/* 64 MB at a fixed address for the codec */
	};

	m4_fw: m4@a0000000 {
		reg = <0 0xa0000000 0 0x1000000>;
		no-map;				/* firmware for a coprocessor: Linux never maps it */
	};
};

&vpu {
	memory-region = <&video_pool>;
};
```

Things to know about CMA:

- `/proc/meminfo` shows `CmaTotal` and `CmaFree`. Free CMA memory is still used for movable pages, so
  it is not wasted.
- **Allocation can be slow** (pages must be migrated) and can fail if something has pinned pages in the
  region for a long time. Allocate big buffers once, at probe or stream start, not per frame.
- **With an IOMMU**, the device can use scattered pages, so CMA matters much less. Many modern SoCs put
  their multimedia blocks behind an IOMMU for this reason.
- A `no-map` region is for memory that another processor or firmware owns. The driver for that
  coprocessor maps it explicitly, typically with `memremap()` or through the remoteproc framework.

## Common mistakes

- `GFP_KERNEL` under a spinlock or in a hard IRQ handler.
- `n * size` computed by hand and passed to `kmalloc()`: an overflow allocates a tiny buffer. Use
  `kcalloc()`/`kmalloc_array()`, or `size_mul()` and `struct_size()` for flexible arrays.
- Dereferencing an `__iomem` pointer, or `memcpy()` to it; use `memcpy_toio()`/`memcpy_fromio()` for
  bulk copies to device memory.
- `virt_to_phys()` on vmalloc or stack memory: the result is meaningless.
- Leaking on error paths in probe; managed (`devm_`) allocations avoid most of these.
- Requesting a huge contiguous buffer late in the system's life without CMA, and seeing it fail only
  after days of uptime.

## References

- Linux kernel `Documentation/core-api/memory-allocation.rst`.
- Linux kernel `Documentation/admin-guide/mm/cma_debugfs.rst` and the `reserved-memory` device tree bindings.
- Linux kernel `Documentation/driver-api/device-io.rst` (`ioremap`, `readl`/`writel`).
