## The idea

A Cortex-M core has the NVIC built in. A Cortex-A or Neoverse system has many cores, hundreds of
device interrupts, inter-processor interrupts and message-signalled interrupts from PCIe. All of them
go through one architected block: the **Generic Interrupt Controller (GIC)**. GICv3 and GICv4 are what
current Arm application processors, servers and most automotive and mobile SoCs use. Reading a GIC
dump, choosing an interrupt's trigger type in device tree, or explaining why an MSI never arrived all
need the model below.

**Background:** exception handling and priorities on a microcontroller are in [The NVIC and Interrupt Service Routines](/lessons/nvic-and-isrs). How Linux splits work between a hard handler and a thread is in [Interrupts, Threaded IRQs and Bottom Halves](/lessons/linux-interrupt-handling). This lesson covers the hardware in between.

## Why it matters

Interrupt routing is where SoC integration, firmware and kernel meet. Typical bugs are an SPI number
that is off by 32 in device tree, an edge/level mismatch that loses interrupts, an MSI that is mapped
in the ITS with the wrong DeviceID, or an interrupt routed to a CPU that was hot-unplugged. Arm,
Qualcomm, NVIDIA and server-silicon interviews expect you to name the GICv3 parts, follow one interrupt
from the wire to end-of-interrupt, and explain how an MSI becomes an LPI.

## The parts of a GICv3

| Block | One per | What it holds |
|---|---|---|
| **Distributor** (GICD, memory-mapped) | system | configuration and routing of **SPIs**: enable, priority, group, trigger, target (`GICD_IROUTER<n>`) |
| **Redistributor** (GICR, memory-mapped) | CPU (PE) | that CPU's **SGIs and PPIs**; LPI tables (`GICR_PROPBASER`, `GICR_PENDBASER`); power state (`GICR_WAKER`) |
| **CPU interface** (system registers `ICC_*_EL1`) | CPU | acknowledge, end-of-interrupt, priority mask, running priority |
| **ITS** (Interrupt Translation Service, optional) | system (one or more) | translates an MSI write (DeviceID, EventID) into an **LPI** for a target redistributor |

Each redistributor has two 64 KiB register frames: `RD_base` (control, LPI tables, `GICR_WAKER`) and
`SGI_base` (`RD_base + 0x10000`, which holds the SGI and PPI enable, priority and group registers).
GICv4 adds two more frames per CPU for virtual LPIs. The CPU interface in GICv3 is a set of system
registers, not MMIO, which makes acknowledge and EOI fast: one `mrs` and one `msr`.

## Interrupt types and IDs

| Type | INTID range | Source | Typical use |
|---|---|---|---|
| **SGI** (software-generated) | 0–15 | written by a CPU (`ICC_SGI1R_EL1`) | IPIs: reschedule, TLB shootdown, function call |
| **PPI** (private peripheral) | 16–31 (extended PPIs 1056–1119 in GICv3.1) | one CPU's own peripherals | architected timers (NS physical timer = INTID 30), PMU, GIC maintenance |
| **SPI** (shared peripheral) | 32–1019 (extended SPIs 4096–5119 in GICv3.1) | device wires | UART, I²C, DMA, GPIO controllers |
| **LPI** (locality-specific) | 8192 and up | messages via the ITS (or direct writes to a redistributor) | PCIe MSI/MSI-X, high-count device interrupts |
| special | 1020–1023 | GIC itself | 1023 = "spurious, nothing pending" |

SGIs, PPIs and SPIs have a four-state life cycle: **inactive → pending → active → inactive**, plus
**active and pending** when the source fires again while the handler is still running. LPIs are
message-based and edge-like: they have no active state, so an LPI can be pending again as soon as it
is acknowledged.

**Device tree numbering trap:** in `interrupts = <GIC_SPI 42 IRQ_TYPE_LEVEL_HIGH>` the 42 is the
*SPI number*, so the INTID is 32 + 42 = 74. PPIs are offset by 16 the same way. SoC manuals list one or
the other; read which before you write the cell.

## Following one interrupt

1. A UART raises its level-sensitive line, which is SPI INTID 74.
2. The **distributor** sees it pending and enabled. It checks the group, then forwards it to the
   redistributor of the target CPU from `GICD_IROUTER74`. That is a specific Aff3.Aff2.Aff1.Aff0
   affinity, or with the IRM bit set "any one participating CPU".
3. The **CPU interface** signals IRQ (or FIQ, depending on group and exception level) if the
   interrupt's priority is higher than both the priority mask `ICC_PMR_EL1` and the running priority.
   Lower numbers are more urgent, as on Cortex-M.
4. The handler reads **`ICC_IAR1_EL1`** (acknowledge). This returns INTID 74, moves it from pending to
   active, and raises the CPU's running priority to its priority. A read that returns 1023 means the
   interrupt went away, or another CPU took it: return without EOI.
5. The driver clears the cause **in the device** so the line drops.
6. The handler writes the same value to **`ICC_EOIR1_EL1`**. With `ICC_CTLR_EL1.EOImode = 0` this both
   drops the running priority and deactivates the interrupt. With `EOImode = 1`, priority drop and
   deactivation are split: a later write to `ICC_DIR_EL1` deactivates. Linux uses split mode when it
   runs at EL2 for KVM, and it lets a forwarded interrupt stay active while a guest handles it.

If step 5 is skipped for a level interrupt, the line is still high at step 6 and the interrupt is
pending again at once: an interrupt storm.

## Priority, grouping and security

- **Priority** is an 8-bit field (`GICD_IPRIORITYR`, one byte per INTID). How many bits are implemented
  is implementation defined (at least 16 levels, more with two security states), and unimplemented
  low bits read as zero. `ICC_CTLR_EL1.PRIbits` says how many there are.
- **Preemption:** `ICC_BPR1_EL1` splits the priority into a group part, which decides preemption, and a
  subpriority, which only orders pending interrupts. This is the same idea as Cortex-M priority
  grouping.
- **Groups:** Group 0 is normally delivered as FIQ to EL3 firmware. Secure Group 1 goes to the secure
  OS (OP-TEE). Non-secure Group 1 goes to Linux or a hypervisor. Only Secure software can change an
  interrupt's group. With two security states, Non-secure priorities are mapped into the less urgent
  half of the range, so Secure interrupts can always preempt Non-secure ones.
- **Pseudo-NMI:** arm64 Linux can mask normal interrupts by raising `ICC_PMR_EL1` instead of setting
  `PSTATE.I`. A few interrupts are given a priority above that mask, so they still arrive inside
  "interrupts disabled" regions. Perf and hard-lockup detection use this
  (`CONFIG_ARM64_PSEUDO_NMI`, boot option `irqchip.gicv3_pseudo_nmi=1`).

## Bare-metal bring-up

This code compiles with `clang --target=aarch64-none-elf -ffreestanding -O2 -Wall -Wextra`. Register
offsets are from Linux `include/linux/irqchip/arm-gic-v3.h` (v6.17). It assumes Non-secure EL1, and
that TF-A has already initialised the Secure side and put the SPIs in Non-secure Group 1, which is the
usual arrangement:

```c
#define GICD_CTLR        0x0000
#define GICD_IGROUPR     0x0080
#define GICD_ISENABLER   0x0100
#define GICD_IPRIORITYR  0x0400
#define GICD_ICFGR       0x0C00
#define GICD_IROUTER     0x6000
#define GICD_CTLR_RWP    (1u << 31)
#define GICD_CTLR_ARE_NS (1u << 4)
#define GICD_CTLR_G1A    (1u << 1)

#define GICR_WAKER       0x0014
#define GICR_WAKER_PS    (1u << 1)   /* ProcessorSleep */
#define GICR_WAKER_CA    (1u << 2)   /* ChildrenAsleep */

#define REG32(base, off) (*(volatile uint32_t *)((base) + (off)))
#define REG64(base, off) (*(volatile uint64_t *)((base) + (off)))

#define read_sysreg(r) ({ uint64_t _v; __asm__ volatile("mrs %0, " #r : "=r"(_v)); _v; })
#define write_sysreg(v, r) __asm__ volatile("msr " #r ", %0" : : "r"((uint64_t)(v)))
#define isb() __asm__ volatile("isb" ::: "memory")

static void gicd_wait_rwp(uintptr_t gicd)
{
	while (REG32(gicd, GICD_CTLR) & GICD_CTLR_RWP)
		;                                  /* register write pending */
}

/* Once, on the boot CPU: enable affinity routing and Non-secure Group 1. */
void gic_dist_init(uintptr_t gicd)
{
	REG32(gicd, GICD_CTLR) = GICD_CTLR_ARE_NS | GICD_CTLR_G1A;
	gicd_wait_rwp(gicd);
}

/* On every CPU: wake its redistributor, then open the CPU interface. */
void gic_cpu_init(uintptr_t gicr_rd)
{
	REG32(gicr_rd, GICR_WAKER) &= ~GICR_WAKER_PS;
	while (REG32(gicr_rd, GICR_WAKER) & GICR_WAKER_CA)
		;
	write_sysreg(read_sysreg(ICC_SRE_EL1) | 1, ICC_SRE_EL1); /* system-register interface */
	isb();
	write_sysreg(0xff, ICC_PMR_EL1);      /* priority mask: let every priority through */
	write_sysreg(0, ICC_BPR1_EL1);        /* all priority bits count for preemption */
	write_sysreg(1, ICC_IGRPEN1_EL1);     /* enable Group 1 interrupts at this CPU */
	isb();
}

/* Configure one SPI (INTID 32..1019): group, priority, trigger, target CPU, enable. */
void gic_spi_enable(uintptr_t gicd, uint32_t intid, uint8_t prio, bool edge, uint64_t mpidr)
{
	uint32_t n = intid / 32, bit = 1u << (intid % 32);
	uint32_t cfg_shift = (intid % 16) * 2 + 1;

	REG32(gicd, GICD_IGROUPR + 4 * n) |= bit;   /* Group 1 (ignored if Secure firmware owns grouping) */
	*(volatile uint8_t *)(gicd + GICD_IPRIORITYR + intid) = prio;
	if (edge)
		REG32(gicd, GICD_ICFGR + 4 * (intid / 16)) |= 1u << cfg_shift;
	else
		REG32(gicd, GICD_ICFGR + 4 * (intid / 16)) &= ~(1u << cfg_shift);
	/* Aff3 in [39:32], Aff2.Aff1.Aff0 in [23:0]; IRM (bit 31) = 0: exactly this CPU */
	REG64(gicd, GICD_IROUTER + 8 * intid) = (mpidr & 0xffffffull) | ((mpidr >> 32) & 0xff) << 32;
	REG32(gicd, GICD_ISENABLER + 4 * n) = bit;  /* write-1-to-set: no read-modify-write */
}

extern void dispatch(uint32_t intid);

/* The IRQ exception handler's body. */
void gic_handle_irq(void)
{
	uint64_t iar = read_sysreg(ICC_IAR1_EL1);  /* acknowledge: pending -> active */
	uint32_t intid = iar & 0xffffff;

	if (intid >= 1020 && intid <= 1023)
		return;                                 /* spurious: nothing to EOI */
	dispatch(intid);                            /* device source must be cleared in here */
	write_sysreg(iar, ICC_EOIR1_EL1);           /* priority drop + deactivate (EOImode 0) */
}
```

Three details matter. `GICR_WAKER` must be cleared before the redistributor forwards anything to a
CPU; forgetting it gives a CPU that never takes an interrupt. Enable registers are **write-1-to-set**
(with matching `ICENABLER` write-1-to-clear), so writing one bit cannot disturb its neighbours. And
the IROUTER affinity comes from that CPU's `MPIDR_EL1`, not from a CPU number.

In Linux all of this lives in `drivers/irqchip/irq-gic-v3.c`. Its `gic_handle_irq()` performs the same
acknowledge, dispatch and EOI sequence.

## LPIs, the ITS and MSIs

A PCIe function signals an MSI by **writing** a value to an address. On a GICv3 system that address is
the ITS register **`GITS_TRANSLATER`**:

1. The device writes its **EventID** (the MSI data) to `GITS_TRANSLATER`. The interconnect supplies the
   **DeviceID**, derived from the PCIe Requester ID through the SMMU and the platform's ID mapping
   (`msi-map` in device tree, the IORT table with ACPI).
2. The ITS looks up the DeviceID in its **device table**. That gives the device's **interrupt
   translation table (ITT)**, which maps the EventID to an LPI INTID and a **collection**.
3. The collection table maps the collection to a target redistributor.
4. That redistributor sets the LPI pending in its **pending table** (`GICR_PENDBASER`, in memory). It
   reads the LPI's priority and enable bit from the **configuration table** (`GICR_PROPBASER`, one byte
   per LPI, also in memory).

Software programs the ITS through a **command queue** in memory (`GITS_CBASER`, `GITS_CWRITER`) with
commands such as `MAPD` (DeviceID → ITT), `MAPC` (collection → redistributor), `MAPTI` (EventID → LPI
and collection), `INV` and `SYNC`. Because the configuration lives in memory, a driver that changes an
LPI's priority or enable state must issue `INV` (or `INVALL`) and `SYNC`, or the redistributor keeps
using a cached copy. Moving an MSI to another CPU is a `MOVI` command, and nothing in the device changes.

**GICv4** extends this to virtual machines. The ITS can deliver a *virtual* LPI straight to a vCPU's
virtual pending table, without trapping to the hypervisor. That is why GICv4.1 matters for
SR-IOV-heavy servers. In plain GICv3 virtualisation, the hypervisor injects every virtual interrupt
through the list registers (`ICH_LR<n>_EL2`).

## In device tree and in a running system

```dts
gic: interrupt-controller@2f000000 {
	compatible = "arm,gic-v3";
	#interrupt-cells = <3>;
	interrupt-controller;
	reg = <0x0 0x2f000000 0x0 0x10000>,     /* GICD */
	      <0x0 0x2f100000 0x0 0x200000>;    /* GICR: 2 x 64 KiB frames per CPU */
	interrupts = <GIC_PPI 9 IRQ_TYPE_LEVEL_HIGH>;  /* maintenance interrupt */
	#address-cells = <2>;
	#size-cells = <2>;
	ranges;

	its: msi-controller@2f020000 {
		compatible = "arm,gic-v3-its";
		msi-controller;
		reg = <0x0 0x2f020000 0x0 0x20000>;
	};
};

uart0: serial@1c090000 {
	interrupts = <GIC_SPI 5 IRQ_TYPE_LEVEL_HIGH>;  /* INTID 37 */
};
```

The addresses follow Arm's FVP base platform; take real ones from your SoC's reference manual. On a
running board, `/proc/interrupts` shows the controller, the hardware INTID and the trigger type
(`GICv3  37 Level  uart-pl011`). PCIe MSIs appear under an ITS-based chip name instead (`ITS-MSI` on many kernels). The per-CPU columns
show where an interrupt actually lands. `/proc/irq/<n>/smp_affinity_list` changes it, which for an
SPI rewrites `GICD_IROUTER` and for an LPI issues an ITS `MOVI`.

## Common failures

| Symptom | Likely cause |
|---|---|
| Interrupt never arrives; it shows as pending in a register dump | Redistributor still asleep (`GICR_WAKER`); `ICC_IGRPEN1_EL1` not set; priority not above `ICC_PMR_EL1`; interrupt in the wrong group |
| The wrong device's handler runs, or nothing happens | Device tree SPI cell given as the INTID (off by 32) |
| Interrupt storm, CPU stuck in the handler | Level interrupt EOI'd before the device cause was cleared |
| Lost interrupts under load, device hangs | Level output configured as edge: a second event while the line is already high creates no new edge |
| MSI-X vectors never fire on one PCIe device | Wrong DeviceID mapping (`msi-map`/IORT), missing `MAPD`/`MAPTI`, or the LPI config change was not followed by `INV`/`SYNC` |
| Interrupts stop after CPU hot-unplug | SPI routed with IRM = 0 to the offline CPU, and nothing migrated it |

## Debug this

*A sensor hub on an Arm64 board raises its interrupt line and holds it high until all status bits are
read. Device tree says `IRQ_TYPE_EDGE_RISING`. The driver works for hours, then the hub stops
reporting. Its status register shows two events pending, and `/proc/interrupts` stops incrementing.*

Diagnosis: the line is level-style, but the GIC is configured for edges. When a second event arrives
while the handler is still reading the first, the line never goes low, so there is no new rising
edge. The GIC never sees another interrupt, and the hub waits forever to be serviced. Fix: describe it
as `IRQ_TYPE_LEVEL_HIGH`, and in a threaded handler request it with `IRQF_ONESHOT`, so the line stays
masked until the thread has drained the status. A level interrupt re-fires for as long as any status
remains, so nothing is lost. Confirm with a logic analyser on the line: it stays high across the hang.

## Interview answer

> **"Walk me through an interrupt on a GICv3 system."**
> "There are three parts per interrupt path. The distributor owns shared peripheral interrupts and
> routes each one by affinity using GICD_IROUTER. Each CPU has a redistributor for its private SGIs and
> PPIs and its LPI tables. The CPU interface is a set of system registers. When a device asserts an
> SPI, the distributor forwards it to the target CPU's redistributor. The CPU interface signals IRQ if
> its priority beats the priority mask and the running priority. The handler reads ICC_IAR1_EL1, which
> returns the INTID and makes it active. The driver clears the device's cause, then writes
> ICC_EOIR1_EL1 for priority drop and deactivation. For PCIe, an MSI is a write of the EventID to the
> ITS translater register. The ITS uses the DeviceID and EventID to find an LPI and a target collection
> in tables that software set up with MAPD, MAPC and MAPTI commands. LPIs have their configuration and
> pending state in memory, so configuration changes need INV and SYNC. Two practical things I always
> check are the SPI-versus-INTID offset in device tree and whether a line is really edge or level."

## References

- Arm, *Generic Interrupt Controller Architecture Specification, GIC architecture version 3 and
  version 4* (IHI 0069), chapters on the distributor, redistributors, CPU interface, LPIs and the ITS.
- Arm, *GICv3 and GICv4 Software Overview* (DAI 0492).
- Linux kernel `drivers/irqchip/irq-gic-v3.c`, `drivers/irqchip/irq-gic-v3-its.c` and
  `include/linux/irqchip/arm-gic-v3.h` (v6.17).
- Linux kernel `Documentation/devicetree/bindings/interrupt-controller/arm,gic-v3.yaml`.
