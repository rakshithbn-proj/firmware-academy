## Why drivers need an API for DMA at all

On a microcontroller, DMA is simple: give the controller a pointer, start it, wait. Under Linux three
things get in the way:

1. **Addresses differ.** The kernel uses virtual addresses. The device sees **bus (DMA) addresses**,
   which may equal physical addresses, may be offset from them, or may be translated by an **IOMMU**
   (an MMU for devices, called an SMMU on Arm). A `dma_addr_t` is the address the device uses; the
   driver never computes it itself.
2. **Caches.** Many Arm SoCs are not **cache-coherent** for DMA: the CPU may hold data in its cache that
   has not reached RAM when the device reads, or stale lines that hide data the device just wrote.
3. **Reach.** A device that drives only 32 address bits cannot reach memory above 4 GB.

The **DMA API** (`<linux/dma-mapping.h>`) hides all three. The driver states what the device can
address and who owns each buffer when; the kernel does cache maintenance, IOMMU programming and, if
needed, copies through **bounce buffers** (swiotlb) that the device can reach. The same driver then
works on coherent and non-coherent systems, with or without an IOMMU. The examples below compile as
modules against a 6.17 kernel.

## Step 1: the DMA mask

```c
	/* The device can only generate 32-bit bus addresses. */
	ret = dma_set_mask_and_coherent(dev, DMA_BIT_MASK(32));
	if (ret)
		return dev_err_probe(dev, ret, "no suitable DMA available\n");
```

The mask tells the kernel which DMA addresses the device can generate. A device that handles 64-bit
addresses should say so (`DMA_BIT_MASK(64)`), or the kernel may bounce buffers above 4 GB for no
reason. A device with a narrower engine (some have 28 or 36 bits) must say that, or it will silently
DMA to the wrong place. If the call fails, the platform cannot satisfy the device and probe should
fail.

## Coherent mappings: memory shared continuously

**Coherent** (or "consistent") memory is visible to CPU and device at the same time without any
cache maintenance calls. Use it for structures both sides touch continually: descriptor rings,
mailboxes, status blocks.

```c
	/* Coherent: a descriptor ring that CPU and device both touch all the time. */
	dd->ring = dmam_alloc_coherent(dev, RING_ENTRIES * sizeof(*dd->ring), &dd->ring_dma,
				       GFP_KERNEL);
	if (!dd->ring)
		return -ENOMEM;
	writel(lower_32_bits(dd->ring_dma), dd->regs + 0x00);	/* tell the device where it is */
```

The call returns two addresses: a CPU pointer for the driver and a `dma_addr_t` for the device's
registers or descriptors. On a non-coherent SoC, the kernel maps this memory **uncached** for the CPU,
which keeps it consistent but makes CPU access slow: fine for 16-byte descriptors, bad for megabytes of
payload the CPU has to process. Allocations come in whole pages, so use them for a few long-lived
buffers, not per-packet. `dmam_alloc_coherent()` is the managed version that frees at unbind;
`dma_alloc_coherent()` and `dma_free_coherent()` are the unmanaged pair.

Ordering still matters even though the memory is coherent: the device must not see the "owned by
device" flag before the rest of the descriptor.

```c
	dd->ring[0].addr_lo = cpu_to_le32(lower_32_bits(dma));
	dd->ring[0].addr_hi = cpu_to_le32(upper_32_bits(dma));
	dd->ring[0].len     = cpu_to_le32(len);
	dma_wmb();				/* descriptor fields before the ownership flag */
	dd->ring[0].flags   = cpu_to_le32(BIT(31));	/* hand to device */
	writel(1, dd->regs + 0x10);		/* doorbell; writel orders after the ring writes */
```

`dma_wmb()` orders writes to coherent memory as seen by the device, and `writel()` guarantees that
earlier writes to memory are visible before the register write that starts the device. Descriptor
fields use fixed-endian types (`__le32`) because the device's byte order does not change with the CPU's.

## Streaming mappings: ownership passes back and forth

Most data buffers (network packets, audio periods, a block of samples) are filled by one side and
consumed by the other. For these, keep the memory cached and use a **streaming** mapping that hands
**ownership** of the buffer to the device and back:

```c
/* Streaming mapping: send one buffer that the CPU has just filled. */
static int dd_send(struct dd *dd, void *buf, size_t len)
{
	dma_addr_t dma;

	dma = dma_map_single(dd->dev, buf, len, DMA_TO_DEVICE);	/* cache clean if needed */
	if (dma_mapping_error(dd->dev, dma))
		return -ENOMEM;
	/* ... write dma into a descriptor, start the device, wait for completion ... */
	dma_unmap_single(dd->dev, dma, len, DMA_TO_DEVICE);
	return 0;
}
```

Between `dma_map_single()` and `dma_unmap_single()` the **device owns the buffer** and the CPU must
not touch it. The direction tells the kernel what cache maintenance to do:

| Direction | Data flows | On a non-coherent system, map/sync for device does | Unmap/sync for CPU does |
|---|---|---|---|
| `DMA_TO_DEVICE` | CPU → device | clean (write back) dirty lines so RAM is current | nothing needed |
| `DMA_FROM_DEVICE` | device → CPU | clean or invalidate (per architecture) so no dirty line can later overwrite the device's data | invalidate so the CPU reads fresh data from RAM |
| `DMA_BIDIRECTIONAL` | both | clean (some architectures also invalidate) | invalidate |

On a coherent system or with no cache issue these calls do little or nothing, which is why missing them
works on a PC and fails on an Arm board. Always check `dma_mapping_error()`: mapping can fail, for
example when the IOMMU or bounce-buffer space is exhausted.

### Reusing a mapped buffer

Mapping and unmapping on every transfer can be expensive with an IOMMU. A receive buffer can stay
mapped for its whole life, with ownership moved by **sync** calls:

```c
/* A receive buffer kept mapped for its whole life and reused. */
static int dd_poll_rx(struct device *dev, void *buf, dma_addr_t dma, size_t len)
{
	dma_sync_single_for_cpu(dev, dma, len, DMA_FROM_DEVICE);	/* CPU owns it now */
	print_hex_dump_bytes("rx: ", DUMP_PREFIX_OFFSET, buf, min_t(size_t, len, 16));
	dma_sync_single_for_device(dev, dma, len, DMA_FROM_DEVICE);	/* back to the device */
	return 0;
}
```

Pass the same `struct device` that mapped the buffer. Read the data only between `sync_for_cpu` and
`sync_for_device`. Reading it before the first call can
return stale cache contents; writing it after the second can be overwritten by a later invalidate.

### Which memory can be mapped

Memory from `kmalloc()` and the page allocator can be passed to `dma_map_single()`. Memory from
`vmalloc()` is only virtually contiguous and cannot; neither can stack variables (with
`CONFIG_VMAP_STACK` the stack is vmalloc memory too) or addresses inside `.rodata`. A streaming buffer
must also not share a cache line with unrelated data that the CPU writes while the device owns the
buffer: an invalidate would discard those writes. Keep DMA buffers in their own allocations, or align
them with `ARCH_DMA_MINALIGN` inside a structure, as the SPI lesson showed.

### Scatter-gather

A large buffer is often physically scattered, such as user pages pinned for a transfer. A
scatter-gather table maps them in one call:

```c
	ret = dma_map_sgtable(dev, sgt, DMA_TO_DEVICE, 0);
	if (ret)
		return ret;

	/* Iterate over the DMA segments: an IOMMU may have merged several pages into one. */
	for_each_sgtable_dma_sg(sgt, sg, i) {
		writel(lower_32_bits(sg_dma_address(sg)), regs + 0x40 + i * 8);
		writel(sg_dma_len(sg), regs + 0x44 + i * 8);
	}
	/* ... start the device, wait for completion ... */
	dma_unmap_sgtable(dev, sgt, DMA_TO_DEVICE, 0);
```

With an IOMMU, the mapped list can have **fewer** segments than the original, because contiguous bus
addresses can be given to scattered pages. Iterate with `for_each_sgtable_dma_sg()` (which uses the
mapped count) and use `sg_dma_address()`/`sg_dma_len()`, not the CPU-side page and length.

## Choosing between coherent and streaming

| Use coherent when | Use streaming when |
|---|---|
| Both sides read and write the memory continually (rings, mailboxes) | Data flows one way per transfer |
| The buffer is small and long-lived | Buffers are large, or the CPU processes the payload |
| You do not want to reason about ownership on every access | You can define clear hand-over points |

A typical network or storage driver uses both: a coherent descriptor ring whose entries point at
streaming-mapped data buffers.

## dmaengine: when the DMA controller is a separate block

Bus-master devices (PCIe cards, Ethernet MACs, GPUs) have their own DMA engines and use the mapping API
above. Simple peripherals such as UARTs, SPI controllers and audio interfaces do not: a shared,
general-purpose **DMA controller** on the SoC moves data between their FIFO registers and memory. Linux
drives that controller through **dmaengine**, and the peripheral's driver is a dmaengine **client**.

The device tree connects the peripheral to its channels:

```dts
&uart3 {
	dmas = <&sdma1 26 4 0>, <&sdma1 27 4 0>;
	dma-names = "rx", "tx";
};
```

The cell format after the controller phandle is defined by each DMA controller's binding. The client
requests a channel by name, configures it for the peripheral and submits transfers:

```c
	dd->rx_chan = devm_dma_request_chan(dev, "rx");		/* "dmas"/"dma-names" in the DT */
	if (IS_ERR(dd->rx_chan))
		return dev_err_probe(dev, PTR_ERR(dd->rx_chan), "rx DMA channel\n");
```

```c
	struct dma_slave_config cfg = {
		.direction      = DMA_DEV_TO_MEM,
		.src_addr       = dd->fifo_phys,	/* peripheral FIFO register */
		.src_addr_width = DMA_SLAVE_BUSWIDTH_4_BYTES,
		.src_maxburst   = 8,			/* match the FIFO threshold */
	};
	struct dma_async_tx_descriptor *desc;
	dma_cookie_t cookie;
	int ret;

	ret = dmaengine_slave_config(dd->rx_chan, &cfg);
	if (ret)
		return ret;

	desc = dmaengine_prep_slave_single(dd->rx_chan, buf_dma, len, DMA_DEV_TO_MEM,
					   DMA_PREP_INTERRUPT);
	if (!desc)
		return -EIO;
	desc->callback = dd_rx_callback;
	desc->callback_param = dd;

	reinit_completion(&dd->rx_done);
	cookie = dmaengine_submit(desc);	/* queued, not started */
	ret = dma_submit_error(cookie);
	if (ret)
		return ret;
	dma_async_issue_pending(dd->rx_chan);	/* now it starts */

	if (!wait_for_completion_timeout(&dd->rx_done, msecs_to_jiffies(1000))) {
		dmaengine_terminate_sync(dd->rx_chan);
		return -ETIMEDOUT;
	}
```

- **prep → submit → issue_pending.** Preparing builds the descriptor, submitting queues it, and nothing
  moves until `dma_async_issue_pending()`. Forgetting the last call is a classic "DMA never completes"
  bug.
- The memory buffer is still mapped with the DMA API, but **for the DMA controller's device**, because
  the controller (and its IOMMU context) is what accesses memory, not the peripheral:

```c
	/* The DMA controller accesses memory, so map for its device, not ours. */
	dma_dev = dmaengine_get_dma_device(dd->rx_chan);
	rx_dma = dma_map_single(dma_dev, rxbuf, 4096, DMA_FROM_DEVICE);
	if (dma_mapping_error(dma_dev, rx_dma))
		return -ENOMEM;

	ret = dd_receive_dmaengine(dd, rx_dma, 4096);
	if (!ret)
		ret = dd_poll_rx(dma_dev, rxbuf, rx_dma, 4096);
	dma_unmap_single(dma_dev, rx_dma, 4096, DMA_FROM_DEVICE);
```

- The callback runs in the controller driver's interrupt or tasklet context: keep it short, typically a
  `complete()` or scheduling work.
- `dmaengine_prep_dma_cyclic()` sets up a ring that repeats forever with a callback per period: the
  standard pattern for audio and continuous ADC capture.
- On timeout or at shutdown, `dmaengine_terminate_sync()` stops the channel and waits for any running
  callback before the buffer is freed.
- `devm_dma_request_chan()` is recent; older code calls `dma_request_chan()` and releases the channel
  with `dma_release_channel()` in `remove()`.

## Debugging DMA problems

- **Data correct on x86, corrupt on the board**: missing sync or unmap, or the CPU touched a buffer the
  device owned. Enable `CONFIG_DMA_API_DEBUG`, which warns about unmapped buffers, wrong directions,
  syncs without mappings and unchecked `dma_mapping_error()`.
- **Device writes "nowhere" or IOMMU faults appear in the log**: the device was given a physical
  address (`virt_to_phys()`) instead of the `dma_addr_t`, a buffer was used after unmap, or a
  dmaengine buffer was mapped for the peripheral instead of the DMA controller.
- **Slow throughput with an IOMMU**: mapping per small buffer; keep buffers mapped and use sync calls.
- **Throughput collapses above 4 GB**: the DMA mask is narrower than the device's real capability, so
  every buffer is bounced. `/sys/kernel/debug/swiotlb/` shows bounce-buffer use.

**Going deeper:** how the IOMMU or SMMU behind these mappings translates and isolates device accesses, and what it costs, is in [IOMMUs, SMMUs and DMA Remapping](/lessons/iommu-and-dma-remapping).

## References

- Linux kernel `Documentation/core-api/dma-api.rst` and `Documentation/core-api/dma-api-howto.rst`.
- Linux kernel `Documentation/driver-api/dmaengine/client.rst` (DMA engine clients).
