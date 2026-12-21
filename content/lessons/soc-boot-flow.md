## Why an SoC boots in stages

A microcontroller starts executing from flash at reset, and its RAM works immediately. An
application processor cannot do that. At power-on its external DRAM is unusable until a controller
and PHY have been configured and trained for the exact memory chips on the board. The large boot
media (eMMC, SD card, NAND, SPI NOR) need drivers. And the firmware that eventually runs, such as
Linux, is far too big for on-chip RAM.

So the SoC boots in a chain of progressively more capable stages. Each one sets up just enough
hardware to load the next.

## The typical Armv8-A chain

| Stage | Runs from | Exception level | Main job | Typical software |
|---|---|---|---|---|
| Boot ROM | Mask ROM inside the SoC | EL3 | Choose a boot device, load and (optionally) verify the first-stage image into on-chip SRAM | Vendor, fixed in silicon |
| First-stage loader | On-chip SRAM (tens to hundreds of KB) | EL3 | Clocks, PMIC, **DRAM initialisation and training**, load the next images into DRAM | U-Boot SPL or TF-A BL2 |
| Secure monitor | DRAM or secure SRAM | EL3 | Stays resident: PSCI power control, world switching for TrustZone | TF-A BL31 |
| Trusted OS (optional) | Secure DRAM | Secure EL1 | Trusted applications: keys, DRM, secure storage | OP-TEE (BL32) |
| Bootloader | DRAM | EL2 (non-secure) | Board init, boot media and network drivers, load kernel + device tree, apply boot policy | U-Boot proper or UEFI (BL33) |
| Kernel | DRAM | EL2 or EL1 | The OS | Linux |

TF-A (Trusted Firmware-A) names its stages BL1, BL2, BL31, BL32 and BL33, and you will see those names
in vendor documentation even where a stage is actually implemented by U-Boot SPL. NXP i.MX 8M and
Rockchip parts, for example, boot ROM → U-Boot SPL (DRAM training) → TF-A BL31 → U-Boot proper.

The exception levels matter. The early stages run at EL3, the most privileged level, and BL31 remains
there for the life of the system. Linux later asks it to start secondary CPUs, reset the board or
enter deep sleep through **PSCI** calls (`SMC` instructions), because only EL3 code may touch those
controls on a secured system. The exception levels and TrustZone lesson covers this split.

## Choosing the boot device

The boot ROM decides where to load the first stage from, using:

- **Boot-mode pins** sampled at reset (often resistors on the board, or DIP switches on dev kits).
- **eFuses / OTP bits** programmed during manufacturing, which can override or lock the pins.
- A fixed **fallback order**: if the primary device has no valid image, try the next one.

Almost every SoC also has a **serial download mode**: if nothing bootable is found, or a recovery pin
is held, the ROM waits for an image over USB or UART. Factory programming and unbricking rely on it
(NXP's `uuu`, Rockchip's "maskrom" mode and the STM32MP's USB DFU mode are examples). Make sure your
board design keeps a way to reach this mode, such as a button or test point, even in production.

Image location is defined by the ROM. On eMMC it is often one of the dedicated **boot partitions**,
which the ROM can read with a minimal protocol; on SD cards, a fixed sector offset. Each vendor wraps
the image in a header the ROM understands, so a plain binary will not boot. The vendor's image
tool (for example `mkimage` with an SoC-specific type) adds it.

## DRAM initialisation is the hard part

The first-stage loader runs in a few hundred KB of on-chip SRAM, before DRAM exists. Its biggest task
is bringing up the DRAM controller: configuring timing parameters for the specific memory chips, then
running **training** sequences that tune the PHY's delays for the board's traces. The parameters
usually come from the SoC vendor's DDR tool, run against the actual board, and the training code is
often a vendor-supplied binary.

When a new board hangs right after the first-stage banner, DRAM configuration is the first suspect.

## Handing over to the kernel

On arm64 the kernel expects (as defined in its boot protocol documentation):

- The MMU off and the data cache off or cleaned for the kernel image.
- Register `x0` holding the physical address of the **device tree blob**; `x1`–`x3` zero.
- Entry at EL2 if possible (so the kernel can run KVM) or EL1.
- Only the primary CPU running. The others are started later through PSCI.

The kernel command line travels inside the device tree, in the `/chosen` node's `bootargs` property,
which U-Boot fills in. A minimal U-Boot boot sequence:

```text
setenv bootargs console=ttymxc1,115200 root=/dev/mmcblk2p2 rootwait ro
load mmc 2:1 ${kernel_addr_r} Image
load mmc 2:1 ${fdt_addr_r} imx8mm-board.dtb
booti ${kernel_addr_r} - ${fdt_addr_r}
```

`booti` takes the kernel address, an initramfs address (`-` for none) and the device tree address.
Real products usually load a single signed **FIT image** that bundles kernel, device tree and
initramfs. The embedded Linux boot-flow lesson continues from here.

## The chain of trust

Secure boot extends the stage-by-stage handover into a chain of verification. Every stage checks the
next stage's signature before running it:

1. A hash of the vendor's or product owner's **root public key** is burned into eFuses. It cannot be
   changed afterwards.
2. The boot ROM, which cannot be modified either, loads the first-stage image with its public key,
   checks the key against the fused hash and verifies the image signature (NXP calls this HAB or
   AHAB; other vendors have their own names).
3. The first-stage loader verifies BL31, OP-TEE and U-Boot, for example as signed FIT images.
4. U-Boot verifies the kernel FIT image before booting it.
5. The kernel verifies the root filesystem, for example with **dm-verity**, which checks every block
   against a signed hash tree as it is read.

If any link skips verification, everything after it is unprotected: an attacker replaces that stage
and controls everything it loads. Two further details matter:

- **Anti-rollback.** A valid signature on an *old*, vulnerable image is still valid. A monotonic
  counter in fuses or in secure storage lets each stage reject versions below a minimum.
- **Closing the device.** Secure boot normally starts in an open mode in which the ROM checks
  signatures and logs failures but still boots. Only after confirming there are no failures do you
  blow the fuse that enforces it. That step is irreversible: a mistake in the keys or in the signing
  process turns every board into a brick.

## Debugging an early boot

- Get a serial console on the first UART. Each stage normally prints a banner ("U-Boot SPL …",
  "NOTICE: BL31 …", "U-Boot …", "Starting kernel …"). The last banner tells you which stage failed.
- Nothing at all: check boot-mode pins, power sequencing, the image header and its location.
- Hang after the first-stage banner: DRAM configuration.
- Hang after "Starting kernel …": usually a wrong device tree, or a console mismatch. Add `earlycon`
  to `bootargs` so the kernel prints before its full console driver is up.
- Know how to reach serial download mode before you start flashing experimental images.

## References

- Trusted Firmware-A documentation, "Firmware Design" (BL1, BL2, BL31, BL33) and "Trusted Board Boot".
- Arm, *Trusted Base System Architecture for A-profile* and *Trusted Board Boot Requirements Client* (DEN 0006).
- Linux kernel `Documentation/arch/arm64/booting.rst` (what the kernel expects from the bootloader).
- U-Boot documentation (docs.u-boot.org), SPL and Falcon mode.
