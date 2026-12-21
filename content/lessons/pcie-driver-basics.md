## PCIe from a driver's point of view

PCI Express is a packet-switched serial link, but software still sees the model of the original
parallel PCI bus: a tree of buses, each holding devices with up to eight functions, each function with
a **configuration space** that identifies it and describes its resources. Embedded systems meet PCIe in
NVMe storage, Wi-Fi and 5G modules, FPGA accelerators, and links between an application processor and
a companion chip. The example driver compiles as a module against a 6.17 kernel.

## Addresses and configuration space

A function is addressed by **bus, device and function** (BDF), written `01:00.0`, with a domain (or
segment) prefix on systems with several host bridges: `0000:01:00.0`. Its configuration space is 256
bytes in the PCI-compatible part, extended to 4 KB on PCIe. The standard header (type 0, for endpoints)
begins:

| Offset | Field | Meaning |
|---|---|---|
| 0x00 / 0x02 | Vendor ID / Device ID | Who made it and what it is; the driver matches on these |
| 0x04 | Command | Enables: bit 1 memory space, bit 2 bus master (may issue DMA), bit 10 INTx disable |
| 0x06 | Status | Bit 4 says a capability list exists; error bits |
| 0x08 | Revision ID, Class code | Class lets generic drivers match (NVMe is class 0x010802) |
| 0x0E | Header type | 0 = endpoint, 1 = bridge; bit 7 = multi-function |
| 0x10–0x24 | BAR 0–5 | Base Address Registers: where the device's memory windows are |
| 0x2C / 0x2E | Subsystem vendor / ID | Identifies the board built around a chip |
| 0x34 | Capabilities pointer | Start of a linked list: power management, MSI, MSI-X, PCIe |
| 0x3C / 0x3D | Interrupt line / pin | Legacy INTx routing |

Capabilities beyond the first 256 bytes form a second list starting at offset 0x100 (extended
capabilities: AER error reporting, SR-IOV, and others). Host bridges expose configuration space to the
CPU through **ECAM**, a memory window in which a function's 4 KB lives at
`base + (bus << 20 | device << 15 | function << 12)`.

## Enumeration

At boot, firmware or the kernel discovers the tree:

1. Read the vendor ID at each device and function number on bus 0. A value of `0xFFFF` means nothing is
   there.
2. For each **bridge** (including the switch ports and root ports of PCIe), assign the next bus number
   to the bus behind it and scan that recursively, depth first, then record the highest bus number
   found below it.
3. **Size every BAR**: write all ones, read back, and see which address bits stuck at zero. The low bits
   are flags: bit 0 says I/O (1) or memory (0), bits 2:1 say 32-bit (00) or 64-bit (10, consuming two
   BAR slots), bit 3 says prefetchable. A 32-bit memory BAR that reads back `0xFFFF0000` decodes
   `~0xFFFF0000 + 1 = 0x10000` bytes: 64 KB.
4. **Assign addresses**: place each BAR inside the host bridge's memory window, and program each
   bridge's forwarding windows to cover everything behind it.

On a PC the firmware usually does this and Linux keeps the assignment. On many embedded Arm boards, the
kernel's host controller driver (often based on the Synopsys DesignWare core) trains the link and Linux
enumerates from scratch, using the `ranges` in the controller's device tree node as the windows to
allocate from.

From user space:

```sh
$ lspci -nn                      # BDF, class, [vendor:device]
$ sudo lspci -vv -s 01:00.0      # BARs, capabilities, link speed and width, driver in use
$ setpci -s 01:00.0 COMMAND      # read a config register by name
$ ls /sys/bus/pci/devices/0000:01:00.0/
config  device  vendor  resource0  driver  remove  ...
```

`lspci -vv` is the first debugging step for a PCIe device: if the link trained at a lower speed or width
than expected (`LnkSta` versus `LnkCap`), or a BAR is reported as unassigned, no driver code will fix it.
`echo 1 > .../remove` followed by `echo 1 > /sys/bus/pci/rescan` re-enumerates a device, useful after
reloading an FPGA bitstream.

## The pci_driver skeleton

A PCI driver declares which IDs it handles, and the PCI core calls `probe()` for each matching function:

```c
static const struct pci_device_id acme_ids[] = {
	{ PCI_DEVICE(ACME_VENDOR_ID, ACME_DEVICE_ID) },
	{ }
};
MODULE_DEVICE_TABLE(pci, acme_ids);

static struct pci_driver acme_driver = {
	.name     = KBUILD_MODNAME,
	.id_table = acme_ids,
	.probe    = acme_probe,
	.remove   = acme_remove,
};
module_pci_driver(acme_driver);
```

`MODULE_DEVICE_TABLE` puts an alias such as `pci:v00001234d00005678sv*sd*bc*sc*i*` in the module, so
udev loads it automatically when the device appears. `PCI_DEVICE_CLASS()` matches by class code
instead, which is how generic drivers such as NVMe bind to every compliant device.

The probe function follows a fixed sequence:

```c
static int acme_probe(struct pci_dev *pdev, const struct pci_device_id *id)
{
	struct device *dev = &pdev->dev;
	struct acme *acme;
	int ret, i;

	acme = devm_kzalloc(dev, sizeof(*acme), GFP_KERNEL);
	if (!acme)
		return -ENOMEM;
	acme->pdev = pdev;
	pci_set_drvdata(pdev, acme);

	ret = pcim_enable_device(pdev);			/* managed: disabled again on unbind */
	if (ret)
		return ret;

	acme->bar0 = pcim_iomap_region(pdev, 0, KBUILD_MODNAME);	/* request + map BAR 0 */
	if (IS_ERR(acme->bar0))
		return dev_err_probe(dev, PTR_ERR(acme->bar0), "BAR 0\n");

	ret = dma_set_mask_and_coherent(dev, DMA_BIT_MASK(64));
	if (ret)
		return dev_err_probe(dev, ret, "no usable DMA configuration\n");
	pci_set_master(pdev);				/* allow the device to issue DMA */
```

- **`pcim_enable_device()`** wakes the device to full power, enables memory decoding and turns on the
  managed (devres) mode for the PCI helpers that follow, so they are undone automatically.
- **`pcim_iomap_region()`** claims one BAR (so no other driver can map it) and maps it, returning an
  `__iomem` pointer used with `readl()`/`writel()`, exactly like a platform device's registers. Older
  code uses `pcim_iomap_regions()` with a bitmask and `pcim_iomap_table()`; both are now deprecated.
- **`pci_set_master()`** sets the bus master bit in the Command register. Without it, the device's DMA
  requests are blocked: a classic "DMA never completes" bug.
- PCIe devices usually handle 64-bit addresses, so set a 64-bit DMA mask, then use the DMA API from the
  DMA lesson for every buffer the device accesses.

## Interrupts: INTx, MSI and MSI-X

| Mechanism | How it works | Vectors | Notes |
|---|---|---|---|
| INTx | Emulated level-triggered wires (INTA–INTD), sent as messages on PCIe | 1, often shared | Legacy; must check whether your device raised it |
| MSI | Device writes a data word to a CPU-specific address | Up to 32, allocated as a block | One address for all vectors |
| MSI-X | Table in a BAR holds an address/data pair and mask bit per vector | Up to 2048 | Each vector independent: one per queue, steered to different CPUs |

Message-signalled interrupts are memory writes, so they are ordered behind the device's DMA writes: when
the interrupt arrives, the data it announces is already in memory. Shared INTx gives no such guarantee
and costs a register read in every handler on the line. Modern drivers ask for vectors with one call and
let the core choose the best available mechanism:

```c
	/* One vector per queue if possible; accept fewer, fall back to MSI, then INTx. */
	acme->nvec = pci_alloc_irq_vectors(pdev, 1, ACME_MAX_QUEUES,
					   PCI_IRQ_MSIX | PCI_IRQ_MSI | PCI_IRQ_INTX);
	if (acme->nvec < 0)
		return acme->nvec;

	for (i = 0; i < acme->nvec; i++) {
		acme->queues[i].acme = acme;
		acme->queues[i].index = i;
		ret = devm_request_irq(dev, pci_irq_vector(pdev, i), acme_queue_irq,
				       pdev->msix_enabled || pdev->msi_enabled ? 0 : IRQF_SHARED,
				       KBUILD_MODNAME, &acme->queues[i]);
		if (ret)
			return ret;
	}

	writel(0, acme->bar0 + REG_IRQ_MASK);		/* unmask once handlers are in place */
```

- `pci_alloc_irq_vectors()` returns how many vectors it allocated, between the minimum and maximum. The
  driver must cope with fewer than it asked for, for example by having queues share vectors.
- `pci_irq_vector(pdev, i)` translates vector index `i` into a Linux IRQ number for `request_irq()`.
- Adding `PCI_IRQ_AFFINITY` spreads the vectors across CPUs automatically: the usual choice for
  multi-queue devices such as NVMe and network cards.
- After `pcim_enable_device()`, the vectors are freed automatically on unbind, after the managed IRQ
  handlers, so the order is right without any code.

With MSI-X, each vector belongs to one queue, so the handler knows what happened without reading a
shared status register:

```c
static irqreturn_t acme_queue_irq(int irq, void *data)
{
	struct acme_queue *q = data;

	/* MSI-X: this vector belongs to one queue, so there is nothing to demultiplex. */
	writel(BIT(q->index), q->acme->bar0 + REG_IRQ_STATUS);
	return IRQ_HANDLED;
}
```

A real driver for a device that can fall back to shared INTx must also check its status register and
return `IRQ_NONE` when the interrupt was not its own.

## Remove and errors

```c
static void acme_remove(struct pci_dev *pdev)
{
	struct acme *acme = pci_get_drvdata(pdev);

	writel(~0u, acme->bar0 + REG_IRQ_MASK);		/* quiesce the device; devres does the rest */
}
```

`remove()` stops the device from generating interrupts and DMA; the managed resources (IRQs, vectors,
BAR mapping, the enable) are released after it returns, in reverse order of acquisition.

PCIe devices can disappear: a link drops, an FPGA is reprogrammed, a module is hot-unplugged. Reads
from a device that is no longer there complete with all ones, so **a register read returning
`0xFFFFFFFF`** is a strong hint that the device is gone, and robust drivers check for it before acting
on the value. Drivers that want to recover from link errors reported by AER implement
`struct pci_error_handlers` (`error_detected`, `slot_reset`, `resume`).

## Bring-up checklist

| Symptom | Check |
|---|---|
| Device missing from `lspci` | Link training: reset timing, reference clock, power; the host controller's log messages |
| Present, but no driver binds | IDs in the table versus `lspci -nn`; module loaded; `driver_override` for testing |
| `pcim_iomap_region()` fails | BAR not assigned (window too small in the device tree `ranges`) or claimed by another driver |
| Registers read `0xFFFFFFFF` | Link down, device in reset, or memory decoding not enabled |
| DMA never completes | `pci_set_master()` missing, wrong DMA mask, or IOMMU faults in the log |
| Interrupts never arrive | Vectors not unmasked in the device, or MSI blocked by the platform; check `/proc/interrupts` |

## References

- Linux kernel `Documentation/PCI/pci.rst`, *How To Write Linux PCI Drivers*.
- Linux kernel `Documentation/PCI/msi-howto.rst` and `Documentation/PCI/pci-error-recovery.rst`.
- PCI-SIG, *PCI Express Base Specification* (configuration space, enumeration, MSI/MSI-X).
