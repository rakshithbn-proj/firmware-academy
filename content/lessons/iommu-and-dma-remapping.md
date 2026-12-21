## The idea

An **IOMMU** is an MMU for devices. It sits between bus masters (PCIe endpoints, GPUs, DMA engines,
display and camera blocks) and memory, and translates the addresses a device issues, **I/O virtual
addresses (IOVAs)**, into physical addresses using page tables the kernel controls. Arm calls its version
the **SMMU** (System MMU, v3 on modern SoCs and servers). Intel calls it VT-d, AMD calls it AMD-Vi.

It solves four problems:

| Problem | Without an IOMMU | With one |
|---|---|---|
| Isolation | any device can DMA anywhere (a buggy or malicious device, or Thunderbolt-style DMA attacks) | a device reaches only pages mapped in its domain |
| Scatter-gather | a buffer of scattered pages needs a device that supports SG lists | the IOMMU maps scattered pages to one contiguous IOVA range |
| Addressing limits | a 32-bit device can't reach memory above 4 GiB (bounce buffers via swiotlb) | IOVAs are allocated below the device's DMA mask, mapped anywhere |
| Virtualisation | guests can't safely drive physical devices | a device is assigned to a VM, which uses guest-physical addresses (stage 2) |

## Why it matters

GPU drivers, NVIDIA virtualisation and data-centre teams, Arm server firmware and automotive SoCs that
partition devices between safety and non-safety VMs all depend on it. NVIDIA postings name IOMMU,
VFIO and SR-IOV explicitly. In bring-up, a mis-programmed stream ID or missing mapping shows up as an
"SMMU fault" and a device that silently stops, so you need to read those faults.

## How an SMMUv3 translates

1. Each transaction carries a **StreamID** (for PCIe, derived from the requester ID: bus, device,
   function) and optionally a **SubstreamID**. SubstreamID is the PCIe **PASID**, identifying a process
   address space.
2. The StreamID indexes the **stream table**, giving a Stream Table Entry: bypass, abort, or translate.
3. For translation, the STE points to **context descriptors**: one per SubstreamID, each with its own page
   table root and ASID. That is stage 1. A second stage, for virtualisation, uses a VMID and stage-2 tables.
4. The page tables use the same formats as the CPU (`drivers/iommu/io-pgtable-arm.c`). Translations are
   cached in the SMMU's **TLBs**, which software invalidates through a **command queue**.
5. Faults are reported through an **event queue**, and Linux logs them from `arm_smmu_evtq_thread()`.

In device tree, each master names its SMMU and stream ID:

```dts
smmu: iommu@2b400000 {
	compatible = "arm,smmu-v3";
	reg = <0x2b400000 0x100000>;
	#iommu-cells = <1>;
	/* interrupts for the event queue, global errors, ... */
};

dma@50000000 {
	compatible = "vendor,dma-engine";
	reg = <0x50000000 0x1000>;
	iommus = <&smmu 0x100>;     /* StreamID 0x100 */
};
```

PCIe root complexes use `iommu-map` to translate requester IDs to StreamIDs (see
`Documentation/devicetree/bindings/iommu/arm,smmu-v3.yaml`). ACPI systems describe the same thing in the
IORT table.

## The DMA API does the work

A driver does **not** program the IOMMU. It calls the ordinary DMA API (*The DMA API and Coherent
Memory*), and the IOMMU layer fills in the details:

- `dma_map_sg()` on a device behind an SMMU reaches `iommu_dma_map_sg()` (`drivers/iommu/dma-iommu.c`),
  which allocates one IOVA range below the device's DMA mask and maps every segment into it. The returned
  list can collapse to a single contiguous segment.
- `dma_unmap_*()` removes the mapping and must invalidate the IOTLB. The kernel batches invalidations in a
  **flush queue** (domain type `IOMMU_DOMAIN_DMA_FQ`) for throughput. `iommu.strict=1` makes every unmap
  synchronous: safer against a device that keeps using a stale mapping, but slower.

Domain types (from `include/linux/iommu.h`):

| Type | Meaning | Used for |
|---|---|---|
| `IOMMU_DOMAIN_IDENTITY` | IOVA = physical address (passthrough) | trusted devices where performance matters (`iommu.passthrough=1`) |
| `IOMMU_DOMAIN_DMA` / `_DMA_FQ` | managed by the DMA API | the default for drivers |
| `IOMMU_DOMAIN_UNMANAGED` | mappings set by an IOMMU-API user | VFIO (VM or user-space drivers), some GPU and remoteproc drivers |
| `IOMMU_DOMAIN_SVA` | shares a process's page tables | shared virtual addressing |

**Background:** coherent and streaming mappings, DMA masks and ownership are covered in [The DMA API and Coherent Memory](/lessons/linux-dma-api); this section only adds what the IOMMU changes underneath them.

## ATS, PRI, PASID and shared virtual addressing

- **ATS (Address Translation Services)**: a PCIe device caches translations in its own **ATC**, saving
  IOMMU lookups. The IOMMU must then send invalidations to the device too.
- **PRI (Page Request Interface)**: the device can ask the OS to fault in a page instead of failing,
  which enables demand paging for devices.
- **PASID**: tags each transaction with a process address space.
- **SVA (shared virtual addressing)**: with PASID + PRI (or pinned memory), the device uses the *same*
  virtual addresses as a user process. A pointer in a GPU or accelerator job means the same thing as in
  the CPU code. This is the hardware basis for unified-memory programming models
  (`drivers/iommu/iommu-sva.c`).

## VFIO and device assignment

**VFIO** (`Documentation/driver-api/vfio.rst`) hands a device to user space or a VM safely. It binds the
device to an `UNMANAGED` domain that maps only that user's memory, exposes its BARs and interrupts through
file descriptors, and refuses to split an **IOMMU group**. A group is a set of devices that can DMA to each
other without passing through the IOMMU, for example behind a PCIe switch without ACS (Access Control
Services). SR-IOV virtual functions are each their own requester, so each can be assigned to a different
VM.

## Costs

- **IOTLB misses** add latency to device accesses. Large IOVA pages (2 MiB or 1 GiB) and ATS reduce them.
- Map/unmap per packet or per frame costs CPU time: invalidation is the expensive part. High-rate drivers
  keep long-lived mappings (page pools, pre-mapped rings).
- With passthrough you lose isolation. That is a deliberate trade-off, and it should be written down as
  one.

## Debug this

*During bring-up, a new camera DMA block captures the first frame and then stops. The kernel log shows:*

```text
arm-smmu-v3 2b400000.iommu: event: F_TRANSLATION client: 50000000.dma sid: 0x100 ssid: 0x0 iova: 0xfff00000 ipa: 0x0
```

Diagnosis: `F_TRANSLATION` means no valid mapping exists for that IOVA. The format matches the
`dev_err()` in `arm-smmu-v3.c`. The device used an address the driver never mapped, or one it unmapped
too early. Typical causes: the driver programmed a physical address (`virt_to_phys`) instead of the
`dma_addr_t` returned by the DMA API; it reused a buffer after `dma_unmap`; or the hardware prefetches
past the end of the mapped buffer. Check that every address written to the device came from
`dma_map_*`/`dma_alloc_*`. Map the full size the hardware may touch. Temporarily try `iommu.strict=1` to
catch use-after-unmap deterministically. If faults name the wrong StreamID, fix the `iommus`/`iommu-map`
property instead.

## Interview answer

> **"Why put an IOMMU in front of a GPU or NIC?"**
> "Isolation first: the device can only reach memory mapped into its domain, so a buggy or malicious
> device, or a DMA attack over an external port, can't scribble over the kernel. Second, it presents
> scattered pages as one contiguous IOVA range, and lets 32-bit devices reach high memory without bounce
> buffers. Third, it makes device assignment to VMs safe, through VFIO and SR-IOV. Drivers don't program
> it directly: `dma_map_sg` goes through `iommu_dma_map_sg`, which allocates IOVAs and maps them, and unmap
> invalidates the IOTLB, batched in a flush queue unless strict mode is set. With PASID, ATS and PRI the
> device can share a process's address space, which is what shared virtual memory for accelerators builds
> on. The costs are IOTLB misses and invalidation overhead, which is why fast-path drivers keep
> mappings long-lived."

## References

- Arm, *System Memory Management Unit Architecture Specification, SMMU architecture version 3* (IHI 0070).
- PCI-SIG, *PCI Express Base Specification* (ATS, PRI, PASID, ACS chapters).
- Linux v6.17: `drivers/iommu/dma-iommu.c`, `drivers/iommu/arm/arm-smmu-v3/arm-smmu-v3.c`,
  `drivers/iommu/io-pgtable-arm.c`, `drivers/iommu/iommu-sva.c`, `include/linux/iommu.h`,
  `Documentation/driver-api/vfio.rst`, `Documentation/devicetree/bindings/iommu/arm,smmu-v3.yaml`.
