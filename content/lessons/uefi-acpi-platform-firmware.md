## The idea

On a PC, a server, and increasingly on Arm laptops and automotive compute platforms, Linux does not get
a device tree. Firmware implementing **UEFI** initialises the platform, loads the OS loader from a disk,
and keeps a few **runtime services** alive. It describes the hardware with **ACPI** tables, some of which
contain bytecode the kernel executes. Platform firmware roles at Intel, AMD, Arm server vendors and
NVIDIA expect you to know both: the UEFI phases and interfaces, and how a device described in ACPI
ends up bound to a Linux driver.

**Background:** the Arm boot chain up to the OS loader (boot ROM, TF-A BL1/BL2/BL31) is in [SoC Boot Flow: Boot ROM to Operating System](/lessons/soc-boot-flow#the-typical-armv8-a-chain). Device tree, the alternative description used by most embedded Linux, is in [Device Tree Fundamentals](/lessons/device-tree-fundamentals).

## Why it matters

Most "Linux doesn't see my device" bugs on servers and PCs are firmware bugs: a missing `_CRS`
resource, a wrong `_HID`, an IORT mapping that breaks MSIs, or a `_STA` method that reports the device
absent. Firmware engineers write the ASL; kernel engineers have to read it and work around it. Arm's
SystemReady certification makes the choice explicit. **SystemReady SR** (servers, following the BSA
and SBBR specifications) requires UEFI and ACPI. **SystemReady IR** and the EBBR specification allow
UEFI with a device tree, which is what U-Boot's UEFI implementation provides on embedded boards.

## UEFI boot phases

| Phase | Runs from | What happens |
|---|---|---|
| **SEC** (Security) | flash, using cache as RAM | first code after reset; establishes temporary memory and the root of trust; hands over to PEI |
| **PEI** (Pre-EFI Initialisation) | flash / cache as RAM | small modules (PEIMs) initialise the CPU, chipset and **DRAM**; results are passed on as **HOBs** (hand-off blocks) |
| **DXE** (Driver Execution Environment) | DRAM | the DXE core dispatches drivers; drivers publish **protocols** (interfaces identified by GUID) for buses, consoles, storage and networking; ACPI and SMBIOS tables are built |
| **BDS** (Boot Device Selection) | DRAM | reads the `BootOrder` and `Boot####` variables, connects the devices needed, and starts the chosen boot option, for example `\EFI\BOOT\BOOTAA64.EFI` on the EFI System Partition (ESP) |
| **TSL** (Transient System Load) | DRAM | the OS loader (GRUB, systemd-boot, or the kernel's own EFI stub) runs using **boot services** |
| **RT** (Runtime) | DRAM | after `ExitBootServices()`, only **runtime services** remain |

On Arm, TF-A takes the role of SEC and PEI: BL1 and BL2 initialise DRAM, BL31 stays resident as the
EL3 monitor, and the UEFI firmware (EDK II, or U-Boot's UEFI layer) runs as **BL33** at EL2. On x86,
DRAM training happens in PEI, often in a vendor binary such as Intel FSP or AMD's AGESA/openSIL code.

**Boot services** (memory allocation, protocol lookup, events and timers, image loading) exist only
until the OS loader calls `ExitBootServices()`. After that the OS owns the hardware. **Runtime services**
stay callable from the OS: `GetVariable`/`SetVariable` (NVRAM variables, including boot entries and
Secure Boot keys), `GetTime`/`SetTime`, `ResetSystem`, `UpdateCapsule` (firmware updates) and
`SetVirtualAddressMap`. Linux reaches them through `efivarfs` (`/sys/firmware/efi/efivars`) and
`efibootmgr`.

**UEFI Secure Boot** checks each image's signature against the `db` database and the `dbx` revocation
list, which are protected by a `KEK` and a platform key (`PK`). Distributions boot through `shim`, a
small loader signed by Microsoft's UEFI CA, which then checks GRUB and the kernel against the
distribution's own key.

## EDK II in one paragraph

EDK II (TianoCore) is the open reference implementation of UEFI and PI. Code is organised in
**packages** (`MdePkg` holds the base library and headers, `MdeModulePkg` the core modules, and there
are platform packages such as `ArmVirtPkg` and `OvmfPkg`). Each module has an `.inf` file (sources,
dependencies, entry point). A platform `.dsc` file says which modules and library instances to build,
and an `.fdf` file lays them out in the flash image. A DXE driver's entry point receives the
`EFI_SYSTEM_TABLE`, from which it reaches boot services and installs its protocols. Commercial
firmware (AMI, Insyde, Phoenix) is built on the same specifications and often on EDK II code.

## ACPI: tables and AML

The OS finds the **RSDP** through the UEFI configuration table. The RSDP points to the **XSDT**, a list of
all other tables:

| Table | Describes |
|---|---|
| **FADT** | fixed hardware features and flags; points to the **DSDT** |
| **DSDT** / **SSDT** | the device namespace, written in **AML** bytecode (compiled from ASL source) |
| **MADT** | interrupt controllers and CPUs: local APICs and IOAPICs on x86, GIC CPU interfaces, distributor, redistributors and ITS on Arm |
| **MCFG** | PCIe ECAM configuration-space windows |
| **SPCR** / **DBG2** | the serial console and the debug port |
| **GTDT** | Arm generic timers and watchdogs |
| **IORT** | Arm I/O topology: which SMMU and ITS each device's IDs pass through (StreamID and DeviceID mapping) |
| **PPTT**, **SRAT**, **SLIT**, **HMAT** | processor and cache topology, NUMA nodes and distances, memory attributes |
| **HEST**, **BERT**, **EINJ** | hardware error reporting and injection (APEI) |

**AML** is what makes ACPI more than a static description. The DSDT and SSDTs define a namespace of
objects under `\_SB` (the system bus), and some objects are **methods** that the kernel's AML
interpreter (ACPICA) executes. Important objects on a device:

| Object | Meaning |
|---|---|
| `_HID`, `_CID` | hardware ID and compatible IDs: a PNP ID (three letters and four hex digits, e.g. `PNP0501` for a 16550 UART) or an ACPI ID (four characters and four hex digits, e.g. `ARMH0011` for the Arm PL011) |
| `_UID` | instance number when there are several of the same device |
| `_CRS` | current resources: MMIO ranges, interrupts, GPIOs, I²C/SPI connections |
| `_STA` | is the device present and enabled? Firmware can hide a device at runtime |
| `_DSD` | device properties (key/value pairs, the equivalent of device tree properties) |
| `_PS0`…`_PS3`, `_PR0`, `_ON`/`_OFF` | power states and power resources: firmware code that turns the device on and off |
| `_OSC` | handshake in which the OS and firmware agree who controls a feature (PCIe hotplug, AER, native power management) |

An SSDT that adds a UART and a sensor. It compiles with `iasl` 0-error/0-warning. `FACM0001` is a
made-up vendor ID for the example; real IDs need a registered vendor prefix:

```text
DefinitionBlock ("ssdt.aml", "SSDT", 2, "FAOEM", "SENSOR", 0x00000001)
{
    Scope (\_SB)
    {
        Device (COM1)                              // a PL011 UART
        {
            Name (_HID, "ARMH0011")                // Arm-assigned ID for PL011
            Name (_UID, 0)
            Name (_CRS, ResourceTemplate ()
            {
                Memory32Fixed (ReadWrite, 0x1C090000, 0x00001000)
                Interrupt (ResourceConsumer, Level, ActiveHigh, Exclusive) { 37 }  // GIC INTID
            })
            Method (_STA, 0) { Return (0x0F) }    // present, enabled, shown, functioning
        }

        Device (TMP0)                              // a vendor temperature sensor
        {
            Name (_HID, "FACM0001")                // vendor prefix + 4 hex digits (ACPI ID)
            Name (_UID, 0)
            Name (_CRS, ResourceTemplate ()
            {
                Memory32Fixed (ReadWrite, 0x2A400000, 0x00000100)
                Interrupt (ResourceConsumer, Level, ActiveHigh, Exclusive) { 120 }
            })
            Name (_DSD, Package ()                 // device properties, readable with device_property_*()
            {
                ToUUID ("daffd814-6eba-4d8c-8a91-bc9bbf4aa301"),
                Package ()
                {
                    Package () { "sample-rate-hz", 100 },
                    Package () { "trip-millicelsius", 95000 },
                }
            })
            Method (_PS0, 0) { }                  // enter D0 (full power): firmware-defined steps
            Method (_PS3, 0) { }                  // enter D3 (off)
        }
    }
}
```

Note that ACPI's `Interrupt()` resource on Arm takes the **GIC INTID** directly (37 = SPI 5), unlike a
device tree `GIC_SPI` cell, which is offset by 32.

## How Linux binds a driver through ACPI

At boot, ACPICA loads the DSDT and SSDTs and walks the namespace. For each `Device` whose `_STA` says
present, the kernel creates an `acpi_device` (visible under `/sys/bus/acpi/devices/`) and, for most
SoC-style devices, a **platform device**. Its MMIO and IRQ resources are translated from `_CRS`.
Drivers then match by `_HID`/`_CID` through an `acpi_match_table`. With the **fwnode property API**, one
driver serves both firmware descriptions. Compile-checked against the 6.17 headers (the names are made
up for the example):

```c
static int tmpsens_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	void __iomem *regs;
	u32 rate = 10;
	int irq;

	regs = devm_platform_ioremap_resource(pdev, 0);  /* reg in DT, Memory32Fixed in _CRS */
	if (IS_ERR(regs))
		return PTR_ERR(regs);
	irq = platform_get_irq(pdev, 0);                 /* interrupts in DT, Interrupt() in _CRS */
	if (irq < 0)
		return irq;
	/* DT property or ACPI _DSD property: same call, same name */
	device_property_read_u32(dev, "sample-rate-hz", &rate);
	dev_info(dev, "rate %u Hz, irq %d (%s)\n", rate, irq,
		 has_acpi_companion(dev) ? "ACPI" : "DT");
	return 0;
}

static const struct of_device_id tmpsens_of_match[] = {
	{ .compatible = "facme,tmp100" },
	{ }
};
MODULE_DEVICE_TABLE(of, tmpsens_of_match);

static const struct acpi_device_id tmpsens_acpi_match[] = {
	{ "FACM0001", 0 },
	{ }
};
MODULE_DEVICE_TABLE(acpi, tmpsens_acpi_match);

static struct platform_driver tmpsens_driver = {
	.probe = tmpsens_probe,
	.driver = {
		.name = "tmpsens",
		.of_match_table = tmpsens_of_match,
		.acpi_match_table = tmpsens_acpi_match,
	},
};
module_platform_driver(tmpsens_driver);
```

Write drivers against `device_property_*()`, `fwnode_*()` and `platform_get_irq()`, not `of_*()`
calls, and they work unchanged on both. There is also a bridge: the special `_HID` **`PRP0001`** plus a
`_DSD` `compatible` property lets ACPI firmware reuse a device tree binding without a new ACPI ID. It
is common for small I²C and SPI devices.

PCIe devices need none of this: they are enumerated through ECAM (from MCFG) exactly as on any other
platform. ACPI only describes the host bridge (`PNP0A08`), its windows, `_OSC` and the IORT ID mapping.

## Device tree or ACPI?

| | Device tree | ACPI |
|---|---|---|
| Nature | static data | data plus executable AML methods |
| Who controls power and clocks | the kernel's drivers (clock, regulator, power-domain frameworks) | firmware methods (`_PSx`, power resources) and SCMI/firmware; the OS calls them |
| Where the description lives | often shipped with the kernel, can change per release | in firmware; one image must work with old and new OSes |
| OS support | Linux, Zephyr, U-Boot, BSDs | Linux, Windows, BSDs, hypervisors |
| Typical use | embedded SoCs, phones, most automotive ECUs | x86 PCs and servers, Arm servers (SystemReady SR), Windows on Arm |
| Strength | flexibility; drivers see the real hardware | stable OS–firmware contract; firmware hides platform quirks |

The real argument is about who owns the platform. With ACPI, firmware abstracts power sequencing and
platform quirks, so a generic distribution kernel boots on hardware it has never seen. With device
tree, the kernel needs drivers for every clock and regulator, which suits tightly integrated embedded
products where one team ships firmware and OS together.

## Inspecting a running system

```sh
# dump all tables, extract and disassemble them
sudo acpidump > acpi.dat && acpixtract -a acpi.dat && iasl -d dsdt.dat ssdt*.dat
ls /sys/firmware/acpi/tables/            # raw tables as files
cat /sys/bus/acpi/devices/*/hid           # the IDs the kernel found
efibootmgr -v                             # UEFI boot entries (Boot####, BootOrder)
dmesg | grep -i -e ACPI -e efi            # table versions, AML errors, runtime service problems
```

Linux can also override or add tables without reflashing firmware: an SSDT can be put in the
initramfs (`CONFIG_ACPI_TABLE_UPGRADE`) or loaded from an EFI variable. Both are invaluable while
debugging firmware.

## Debug this

*An Arm server boots a distribution kernel. The PCIe NVMe drive enumerates and `lspci` shows it, but
the driver times out waiting for its first completion. `/proc/interrupts` shows no MSI-X activity for
it, and dmesg contains no SMMU faults. The same drive works in another slot that sits behind a
different root port.*

Diagnosis: the device's MSI writes reach the ITS with a DeviceID that does not match what Linux mapped.
On ACPI Arm systems that mapping comes from the **IORT**: Requester ID → SMMU StreamID → ITS DeviceID.
An ID-mapping entry for that root complex range is wrong or missing, so the ITS drops the writes, or
maps them to the wrong device's table. That would explain why the slot behind the other root port
works. Check with `iasl -d` on the extracted IORT and compare the ID-mapping ranges with the slot's bus
numbers. Fix it in firmware. Meanwhile, booting with `pci=nomsi` (legacy INTx) confirms the diagnosis.

## Interview answer

> **"How does Linux discover hardware on a UEFI/ACPI server, and how does that differ from device
> tree?"**
> "UEFI firmware runs SEC and PEI to bring up the CPU and DRAM (on Arm, TF-A does that part). DXE then
> loads drivers that publish protocols and build the ACPI tables, and BDS picks a boot option from the
> BootOrder variables. The OS loader or the kernel's EFI stub uses boot services, then calls
> ExitBootServices. From then on only runtime services such as variables, time, reset and capsule
> update remain. Linux finds the RSDP through the UEFI configuration table and from there the XSDT:
> MADT for the interrupt controller, MCFG for PCIe, IORT on Arm for SMMU and ITS ID mapping, and the
> DSDT and SSDTs, whose AML namespace describes devices with _HID, _CRS, _STA and _DSD. ACPICA
> evaluates them, the kernel creates platform devices, and drivers match on the _HID through an
> acpi_match_table. If the driver uses the fwnode property API, one driver works for both DT and ACPI.
> The real difference is that ACPI is a contract where firmware owns power sequencing through methods,
> so one OS image boots many platforms. Device tree is static data, and the kernel controls everything
> itself."

## References

- UEFI Forum, *Unified Extensible Firmware Interface (UEFI) Specification*, version 2.10 or later, and
  *Platform Initialization (PI) Specification* (SEC, PEI, DXE).
- UEFI Forum, *Advanced Configuration and Power Interface (ACPI) Specification*, version 6.5 or later.
- Arm, *Base System Architecture* (DEN 0094), *Base Boot Requirements* (DEN 0044, SBBR) and *Embedded
  Base Boot Requirements* (EBBR); Arm, *IO Remapping Table* (DEN 0049).
- Linux kernel `Documentation/firmware-guide/acpi/enumeration.rst`, `Documentation/arch/arm64/acpi_object_usage.rst`
  and `Documentation/admin-guide/acpi/ssdt-overlays.rst` (v6.17).
- TianoCore EDK II documentation: *EDK II Module Writer's Guide* and the DSC/INF/FDF specifications.
