## Why device tree exists

On a PC, the firmware describes the hardware (ACPI) and buses like PCI can enumerate themselves. On a
typical ARM SoC, most peripherals sit at fixed addresses on an on-chip bus and **cannot be
discovered**. Linux needs to be told: "there is a UART at 0x4000_c000, using interrupt 37 and this clock".

The **device tree** (DT) is that description: a tree of nodes written in source form (`.dts`, with
shared parts in `.dtsi`), compiled by `dtc` into a binary blob (`.dtb`) that the bootloader hands to the
kernel. The same kernel binary can then boot many boards: only the DTB changes.

## Anatomy of a node

```dts
/ {
    soc {
        #address-cells = <1>;
        #size-cells = <1>;

        uart2: serial@4000c000 {
            compatible = "acme,soc-uart", "ns16550a";
            reg = <0x4000c000 0x100>;
            interrupts = <GIC_SPI 37 IRQ_TYPE_LEVEL_HIGH>;
            clocks = <&rcc 12>;
            status = "okay";
        };
    };
};
```

- **Node name** `serial@4000c000`: a generic name plus the *unit address*, which matches the first
  `reg` address.
- **Label** `uart2:` lets other nodes (and overlays) refer to this node as `&uart2`.
- **`compatible`**: a list from most specific to most generic. This is how a driver is chosen.
- **`reg`**: address/size pairs. How many 32-bit cells each takes is set by the **parent's**
  `#address-cells` and `#size-cells`.
- **`interrupts`**: interpreted by the interrupt controller this node belongs to (its
  `interrupt-parent`, often inherited). For an Arm GIC: type, number and trigger flags.
- **`clocks = <&rcc 12>`**: a **phandle** (a reference to another node) followed by that provider's
  arguments; how many arguments is defined by the provider's `#clock-cells`.
- **`status`**: `"okay"` enables the device; `"disabled"` keeps it in the tree but not probed.

## How compatible strings bind drivers

At boot the kernel turns enabled nodes into devices (on SoC buses, *platform devices*). A driver
declares the strings it supports:

```c
static const struct of_device_id acme_uart_of_match[] = {
    { .compatible = "acme,soc-uart" },
    { }
};
MODULE_DEVICE_TABLE(of, acme_uart_of_match);
```

The driver core walks the node's `compatible` list in order and binds the first driver that matches.
If no `acme,soc-uart` driver exists, the generic `ns16550a` driver can still drive the port. That fallback
is why the list goes from specific to generic.

Strings are `"vendor,device"`, and the properties each one requires are documented as **bindings**
(YAML schemas under `Documentation/devicetree/bindings/`). `make dtbs_check` validates your DTS against
them.

## Board files: SoC .dtsi plus board .dts

The SoC vendor ships a `.dtsi` that describes every peripheral, mostly `status = "disabled"`. Your board
`.dts` includes it and switches on what the board actually wires up:

```dts
#include "acme-soc.dtsi"

&uart2 {
    status = "okay";
    pinctrl-names = "default";
    pinctrl-0 = <&uart2_pins>;
};
```

Referencing `&uart2` and overriding properties is the everyday way to customise a board without
copying the SoC description.

## Overlays for add-on boards

A **device tree overlay** (`.dtso` compiled to `.dtbo`) patches a base tree, for example for a HAT,
cape or sensor board. The bootloader (U-Boot `fdt apply`) or the kernel's overlay support applies it
before the devices are probed:

```dts
/dts-v1/;
/plugin/;

&i2c1 {
    #address-cells = <1>;
    #size-cells = <0>;
    status = "okay";

    temp@48 {
        compatible = "ti,tmp102";
        reg = <0x48>;
    };
};
```

On I²C the child `reg` is the 7-bit device address, so `#size-cells = <0>`.

## Debugging checklist

- `/proc/device-tree/` (or `/sys/firmware/devicetree/base/`) shows the tree the kernel actually
  received. Compare it with what you think you built.
- `dtc -I fs -O dts /proc/device-tree` decompiles it back to source.
- Driver not probing? Check `status`, the exact `compatible` spelling, and
  `/sys/kernel/debug/devices_deferred` for probes waiting on a clock, regulator or GPIO.

## References

- devicetree.org, *Devicetree Specification*, release v0.4.
- Linux kernel `Documentation/devicetree/usage-model.rst` and `Documentation/devicetree/overlay-notes.rst`.
- Linux kernel `Documentation/devicetree/bindings/writing-schema.rst` (dt-schema and `make dtbs_check`).
