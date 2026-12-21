## Privilege in ARMv8-A: exception levels

ARMv8-A defines four **exception levels**. Higher numbers are more privileged:

| Level | Typically runs | Can |
|---|---|---|
| **EL0** | applications | only unprivileged instructions |
| **EL1** | OS kernel (Linux) | configure its own MMU (stage 1), handle syscalls and IRQs |
| **EL2** | hypervisor (KVM, Xen) | stage-2 translation, trapping guests' system-register accesses |
| **EL3** | secure monitor (TF-A BL31) | switch between security states, own the root configuration |

You move **up** only by taking an exception: an interrupt, abort, or an explicit call: `SVC` (EL0→EL1),
`HVC` (→EL2), `SMC` (→EL3). You move **down** with `ERET`, which restores state from `SPSR_ELx` and
`ELR_ELx`. Each level has its own vector table (`VBAR_ELx`) and stack pointer.

## TrustZone: two worlds

TrustZone adds a second axis, the **security state**. The processor runs either in the
**Secure** or the **Non-secure** world:

```
        Non-secure world              Secure world
EL0     apps                          trusted applications (TAs)
EL1     Linux                         trusted OS (OP-TEE)
EL2     hypervisor                    Secure EL2 (Armv8.4+, e.g. a secure partition manager)
EL3     ───────────── secure monitor (TF-A BL31) ─────────────
```

- The **NS bit** (`SCR_EL3.NS`) selects the world for the levels below EL3. Only EL3 can change it,
  which is why the secure monitor is the gatekeeper.
- Every bus transaction carries an **NS attribute**. A TrustZone address-space controller (**TZASC**)
  filters DRAM regions, and a protection controller (TZPC) marks peripherals secure. Non-secure software
  physically cannot read secure memory: the bus rejects the access.
- Interrupts can be routed as secure (Group 0/Secure Group 1 on a GIC) so the normal world can't mask
  or observe them.

## The secure monitor

A Non-secure kernel requests secure services with `SMC #0`, following the **SMC Calling Convention**
(function ID in `x0`, arguments in `x1`–`x7`). The monitor at EL3 saves the Non-secure context,
switches `NS`, restores the Secure context and enters the secure OS. The return path does the reverse.

### Encoding a call

The function ID in `w0` is not an arbitrary number. The SMC Calling Convention packs it as:

| Bits | Field | Example: a vendor service, function 1 |
|---|---|---|
| 31 | 1 = fast call (atomic, runs to completion), 0 = yielding call | 1 |
| 30 | 1 = SMC64 (64-bit arguments), 0 = SMC32 | 1 |
| 29:24 | owner: 0 Arm architecture, 1 CPU, **2 SiP (silicon vendor)**, 3 OEM, 4 standard (PSCI), 48–49 trusted apps, … | 2 |
| 15:0 | function number | 1 |

So the ID is `0xC2000001`. In a Linux driver the kernel builds and issues it for you:

```c
#include <linux/arm-smccc.h>

#define SIP_FUSE_READ ARM_SMCCC_CALL_VAL(ARM_SMCCC_FAST_CALL, ARM_SMCCC_SMC_64, \
                                         ARM_SMCCC_OWNER_SIP, 1)      /* 0xC2000001 */

static int read_fuse(u32 index, u64 *val)
{
    struct arm_smccc_res res;

    arm_smccc_1_1_invoke(SIP_FUSE_READ, index, &res);   /* SMC or HVC, as firmware advertises */
    if ((long)res.a0 < 0)                               /* SMCCC_RET_NOT_SUPPORTED is -1 */
        return -EOPNOTSUPP;
    *val = res.a1;
    return 0;
}
```

`arm_smccc_1_1_invoke()` uses whichever conduit (`smc` or `hvc`) the firmware advertised through PSCI,
which matters under a hypervisor. The macro values here are from the kernel's
`include/linux/arm-smccc.h`; the result convention for a SiP call is set by the vendor's firmware.

Linux uses this all the time without you noticing: **PSCI** (CPU on/off, suspend, system reset) is
implemented by TF-A behind SMC calls, and `enable-method = "psci"` in the device tree points Linux at it.

## Where TrustZone sits in the boot chain

Trusted Firmware-A boots in stages: the boot ROM (BL1) verifies BL2, BL2 initialises DRAM and verifies
**BL31** (the resident EL3 monitor), **BL32** (the trusted OS, often OP-TEE, at Secure EL1) and **BL33**
(U-Boot or UEFI, in the Non-secure world). The order matters for TrustZone because the secure world
must be configured, with the TZASC regions programmed and secure interrupts routed, before any
Non-secure code runs. How each stage is loaded is in
[SoC Boot Flow: Boot ROM to Operating System](/lessons/soc-boot-flow#the-typical-armv8-a-chain), and how
each image is authenticated is in
[Firmware Loading, Signing and Security](/lessons/firmware-signing-and-security#the-chain-of-trust).

## What OP-TEE is for

OP-TEE runs **trusted applications** that keep secrets away from a compromised Linux: key storage
backed by fuses or RPMB, DRM, secure firmware update checks, attestation. Linux talks to it through the
`tee` driver (`/dev/tee0`) using the GlobalPlatform TEE Client API. Calls cross worlds via SMCs through
BL31.

## Design notes

- Keep EL3 and secure-world code **small**: a bug there undermines everything.
- Treat every argument from the Non-secure world as hostile. Validate pointers and sizes against the
  secure memory map (see the next section).
- Armv9's Confidential Compute Architecture adds a Realm world (managed by RMM firmware) beside Secure
  and Non-secure. The same principles apply.

## Validating a Non-secure buffer

A secure service that accepts a buffer address and length from Linux must check that the whole range
lies in memory the Non-secure world owns. Otherwise Linux can point it at secure memory and have the
secure world read or overwrite its own secrets (a "confused deputy"). The obvious check is wrong:

```c
/* The Non-secure DRAM window the secure service may touch, [NS_BASE, NS_END). */
#define NS_BASE 0x80000000ull
#define NS_END  0xC0000000ull

/* WRONG: addr + len can wrap past 2^64 and land back inside the window. */
bool ns_range_ok_bad(uint64_t addr, uint64_t len)
{
    return addr >= NS_BASE && addr + len <= NS_END;
}

/* Right: never compute a sum that can overflow; compare against the space left. */
bool ns_range_ok(uint64_t addr, uint64_t len)
{
    if (addr < NS_BASE || addr >= NS_END)
        return false;
    return len <= NS_END - addr;
}
```

With `addr = 0x8000_1000` and `len = 0xFFFF_FFFF_FFFF_F000`, `addr + len` wraps to `0x8000_0000`, so
the naive check passes, and the service then copies far beyond the window. Both versions were tested
on the host under AddressSanitizer and UBSan: the naive check accepts that input, the safe one rejects
it. Two more rules in real secure services: copy the arguments into secure memory before checking them,
so Linux cannot change them between the check and the use (a time-of-check to time-of-use race), and
map Non-secure buffers with Non-secure attributes, so the bus enforces the boundary as well.

## Debug this

> After OP-TEE is enabled on a new board, Linux boots most of the time but sometimes panics early
> with `SError Interrupt on CPU0`, or a driver crashes in `memset` during probe. With OP-TEE disabled,
> everything is stable.

1. **An SError or external abort on a plain memory access means the bus rejected it.** A TZASC
   blocking a Non-secure access to secure DRAM reports exactly that, often asynchronously, so the
   reported PC can be a few instructions after the faulting access.
2. **Compare the memory maps.** OP-TEE's secure carve-out (for example 32 MB at `0xFE00_0000`) is
   protected by the TZASC from BL2 onwards. The device tree passed to Linux still describes all DRAM
   as normal memory, with no `reserved-memory` node for the carve-out.
3. **That explains "sometimes".** Linux only crashes when the page allocator happens to hand out a
   page from the carve-out, which depends on boot timing and memory pressure.
4. **Fix:** describe the carve-out in the device tree as `reserved-memory` with `no-map`, or let the
   firmware patch the device tree it passes on (TF-A and OP-TEE can do this). Then confirm with
   `cat /proc/iomem` that the region is no longer listed as System RAM.
5. **Make it a test:** a boot check that compares the DT's reserved regions with the firmware's
   configuration catches the next board variant with a different carve-out size.

## Interview answer

> **"Explain exception levels and TrustZone on Armv8-A."**
>
> Exception levels are the privilege axis: EL0 applications, EL1 the kernel, EL2 a hypervisor, EL3 the
> secure monitor. You go up only by taking an exception (SVC, HVC, SMC, an interrupt or an abort) and
> down with ERET. TrustZone adds a second axis, Secure and Non-secure. Only EL3 can switch worlds, and
> every bus transaction carries an NS bit, so a TZASC can stop Non-secure masters from touching secure
> memory in hardware. Linux calls into the secure world with SMCs following the SMC Calling Convention,
> for PSCI or for a trusted OS such as OP-TEE. The design rules: keep the secure side small, treat
> every Non-secure argument as hostile (overflow-safe range checks, copy before checking), and make
> sure the Non-secure memory map excludes secure carve-outs.


## References

- Arm, *Arm Architecture Reference Manual for A-profile architecture* (DDI 0487), chapters on exception levels and Security states.
- Arm, *SMC Calling Convention* (DEN 0028) and *Power State Coordination Interface* (DEN 0022).
- Trusted Firmware-A documentation (trustedfirmware-a.readthedocs.io) and OP-TEE documentation (optee.readthedocs.io).