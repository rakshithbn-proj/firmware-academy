## The one rule: a device must never become a brick

An over-the-air update replaces the code that does the updating, on a device you cannot reach,
with power that may fail at any moment. Every design decision follows from one requirement: **at
every instant, power loss must leave a device that boots something that can retry the update.**

## Flash layout

A typical dual-slot layout:

```text
0x08000000  ┌──────────────────────┐
            │ Bootloader (32 KB)    │  never updated in the field, or only with great care
0x08008000  ├──────────────────────┤
            │ Slot A (224 KB)       │  primary: the image that runs
0x08040000  ├──────────────────────┤
            │ Slot B (224 KB)       │  secondary: the downloaded update
0x08078000  ├──────────────────────┤
            │ Swap / scratch, state │  update state, swap progress, counters
0x08080000  └──────────────────────┘
```

The application downloads the new image into the inactive slot **while running normally**. A failed
or interrupted download harms nothing: the old image keeps running, and the download restarts.

Two common strategies:

- **A/B (execute in place from either slot).** The bootloader boots whichever slot is marked active.
  Switching is just a metadata write, and the old image stays intact for rollback. The image must be
  linked to run from either address (position-independent), or built twice, once per slot.
- **Swap.** The bootloader copies the new image into the primary slot, keeping the old one in the
  secondary, using a scratch area and a progress record so an interrupted swap resumes where it
  stopped. Images always run from the same address, at the cost of a longer, flash-wearing install.
  MCUboot implements this well.

On chips with **dual-bank flash** and bank swapping, the hardware remaps the banks, which gives A/B
without position-independent code.

## Verify before you boot

The bootloader must check an image before running it:

1. **Integrity.** A hash (SHA-256) over the image, compared with the value in the image header,
   detects corruption from an incomplete download or a flash error. A CRC detects accidents but not
   tampering.
2. **Authenticity.** A **signature** over that hash, verified with a public key embedded in the
   bootloader (ECDSA P-256 or Ed25519), proves the image came from you. Without it, anyone who can
   reach the update channel can run code on your device. The private key lives in an HSM or a
   protected build service, never in the repository.
3. **Anti-rollback.** A security version number in the signed header, compared with a monotonic
   counter in the device (OTP fuses or protected flash), stops an attacker from installing an older,
   validly signed image that has a known vulnerability.

Secure boot extends this chain downward. The chip's ROM verifies the bootloader, the bootloader
verifies the application, and each stage trusts only what the previous one verified. That only works
if the bootloader itself cannot be rewritten. Lock its flash region with write protection, and
disable debug access in production.

## Trial boot and rollback

A valid signature proves the image is authentic, not that it works. A new image might crash at
start-up or lose its network connection, and then it could never receive a fix. So:

1. After installing, the bootloader marks the new image as **pending/trial** and boots it.
2. The application runs its self-checks: peripherals initialize, it reaches the server, it can
   download. Then it **confirms** the image by writing a flag.
3. If the device resets before confirmation (crash, watchdog, power loss), the bootloader sees an
   unconfirmed trial image and **reverts** to the previous one.

The watchdog is essential here. An image that hangs without crashing must still reset the device,
so the bootloader gets the chance to roll back. Confirm only after the checks that matter. Confirming
in the first line of `main()` defeats the purpose.

## Jumping from bootloader to application

Jumping is more than calling a function pointer. The application expects a chip that looks freshly
reset:

```c
typedef void (*entry_t)(void);

void jump_to_app(uint32_t app_base)
{
    uint32_t sp    = ((uint32_t *)app_base)[0];
    uint32_t entry = ((uint32_t *)app_base)[1];

    if (sp < RAM_START || sp > RAM_END || (entry & 1u) == 0) {
        return;                                  /* not a plausible image: stay in bootloader */
    }

    __disable_irq();
    SysTick->CTRL = 0;                           /* stop SysTick */
    for (unsigned i = 0; i < 8; i++) {           /* disable and clear every NVIC interrupt */
        NVIC->ICER[i] = 0xFFFFFFFF;
        NVIC->ICPR[i] = 0xFFFFFFFF;
    }
    deinit_bootloader_peripherals();             /* clocks, DMA, UART back to reset state */

    SCB->VTOR = app_base;                        /* the application's vector table */
    __DSB(); __ISB();
    __set_MSP(sp);
    __enable_irq();                              /* the app reconfigures its own interrupts */
    ((entry_t)entry)();
}
```

Forgetting any of these causes failures that only happen after an update: a pending UART interrupt
fires into the application's table before its driver is ready, a DMA channel keeps writing into RAM
the application now uses, or the application's vector table is never used.

## Testing the update path

The update path is the code most likely to brick devices and the least exercised. Test it on real
hardware, continuously:

- **Power-cut tests**: cut power at random points during download, install and swap, thousands of
  times with a relay rig, and check that the device always comes back.
- **Bad images**: corrupted, truncated, wrongly signed, older version, wrong product. All must be
  refused.
- **Bad firmware**: an image that crashes at boot, and one that hangs. Both must roll back.

Use a proven bootloader (MCUboot, or your vendor's secure bootloader) rather than writing your own.
Your effort then goes into the parts specific to your product: the download protocol, the
confirmation criteria and the power-cut testing.

## References

- MCUboot, *Design* documentation (docs.mcuboot.com): image slots, swap, trial boot and rollback.
- IETF RFC 9019, *A Firmware Update Architecture for Internet of Things* (2021).
- NIST SP 800-193, *Platform Firmware Resiliency Guidelines* (2018).
