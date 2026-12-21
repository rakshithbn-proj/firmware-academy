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

Linux uses this all the time without you noticing: **PSCI** (CPU on/off, suspend, system reset) is
implemented by TF-A behind SMC calls, and `enable-method = "psci"` in the device tree points Linux at it.

## A modern boot chain

Trusted Firmware-A splits boot into stages:

1. **BL1**: boot ROM (immutable root of trust). Verifies and loads BL2.
2. **BL2**: trusted boot firmware. Initialises DRAM, then verifies and loads the next images using
   certificates chained to keys fused in the SoC.
3. **BL31**: the EL3 runtime (secure monitor, PSCI). Stays resident.
4. **BL32**: the trusted OS, often **OP-TEE**, at Secure EL1.
5. **BL33**: the Non-secure bootloader (U-Boot or UEFI), which boots Linux at EL2 or EL1.

Each stage authenticates the next, so a modified bootloader or kernel can be rejected before it runs.

## What OP-TEE is for

OP-TEE runs **trusted applications** that keep secrets away from a compromised Linux: key storage
backed by fuses or RPMB, DRM, secure firmware update checks, attestation. Linux talks to it through the
`tee` driver (`/dev/tee0`) using the GlobalPlatform TEE Client API. Calls cross worlds via SMCs through
BL31.

## Design notes

- Keep EL3 and secure-world code **small**: a bug there undermines everything.
- Treat every argument from the Non-secure world as hostile. Validate pointers and sizes against the
  secure memory map.
- Armv9's Confidential Compute Architecture adds a Realm world (managed by RMM firmware) beside Secure
  and Non-secure. The same principles apply.

## References

- Arm, *Arm Architecture Reference Manual for A-profile architecture* (DDI 0487), chapters on exception levels and Security states.
- Arm, *SMC Calling Convention* (DEN 0028) and *Power State Coordination Interface* (DEN 0022).
- Trusted Firmware-A documentation (trustedfirmware-a.readthedocs.io) and OP-TEE documentation (optee.readthedocs.io).
