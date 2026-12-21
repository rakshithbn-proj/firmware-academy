## The idea

A board that does not boot gives you almost no information, and a board stuck in a reset loop gives you
the same few seconds over and over. The method is to **locate the failure by stage** before forming any
theory. Find the last thing that provably happened (a pin toggled, a banner printed, a reset flag set)
and the first thing that did not. Then make the next failure leave evidence behind, by putting
breadcrumbs in RAM that survives a reset.

**Background:** the boot stages themselves are in [SoC Boot Flow: Boot ROM to Operating System](/lessons/soc-boot-flow) and [Startup Code and the Reset Handler](/lessons/startup-code). Decoding reset flags and the reason a watchdog exists are in [Watchdog Timers](/lessons/watchdogs#knowing-why-you-reset). Reading a fault's stacked registers is in [HardFault Analysis](/lessons/hardfault-analysis). This lesson combines them into a procedure.

## Why it matters

Board bring-up, manufacturing returns and field resets all start with "it doesn't boot". The causes span
every layer: a power rail that comes up in the wrong order, a crystal that does not start in the cold,
DRAM timing, a flash image at the wrong address, a watchdog that is never fed during a slow filesystem
check. Bring-up and BSP interviews ask for a systematic approach, and they penalise jumping straight to
"reflash it".

## Locate the stage first

| Last evidence you have | Failure is in | Check |
|---|---|---|
| Nothing: no UART, no LED, debugger cannot connect | power, reset, clock, boot mode | rails and their order on a scope; reset line released; crystal oscillating; boot-mode straps |
| Debugger connects only "under reset", core runs away immediately | first instructions of the image | image location and vector table: first word = initial SP in RAM, second = reset handler (odd, Thumb); option bytes, flash protection |
| Boot ROM message or USB download mode appears, nothing after | boot image not found or rejected | boot device, image header, signature (secure boot), image offset |
| First-stage banner (`U-Boot SPL`, `BL2`), then silence | DRAM initialisation or the load of the next stage | DRAM parameters and training log; power and clock of the DRAM rail |
| Second-stage banner (U-Boot, `BL31`), hang at `Starting kernel ...` | kernel entry | device tree address and contents, kernel load address, console mismatch: add `earlycon` |
| Kernel log stops part-way | a driver or initcall | `initcall_debug ignore_loglevel`; the last initcall named is the culprit or its neighbour |
| System runs, then resets after a fixed time | watchdog, brown-out | reset-cause flags; breadcrumbs; supply under load |

Two tools give you evidence before a console exists:

- **A GPIO toggle or LED** set in the first lines of the reset handler, before clocks are configured,
  proves the core runs your code. Move it later and later (a binary search over the boot code) until
  it stops toggling.
- **A debugger attached without resetting the target** ("attach" rather than "load") shows where the
  core is *now*: its PC, LR and fault status registers. For a reset loop, "connect under reset" plus a
  breakpoint on the reset handler, or on the fault handler, catches the core before it resets again.

On Linux SoCs, ask for the earliest console the kernel has. `earlycon` (with `stdout-path` in the
device tree `chosen` node, or explicitly, e.g. `earlycon=pl011,0x9000000`) prints from the first C code
of the kernel. `keep_bootcon` keeps that console alive if the real console driver fails to take over.

## Watchdog resets: make the next one leave evidence

Reset-cause flags say *that* a watchdog fired. To know *where* the system was, keep a record in RAM that
the startup code neither zeroes nor initialises, and update it at each boot milestone. This code is
compile-checked for Cortex-M4 with clang. A host simulation of a cold start, three watchdog resets in a
row, a good boot and a corrupted record passed:

```c
#define CRUMB_MAGIC  0xB007C0DEu
#define SAFE_MODE_AFTER 3u               /* watchdog resets in a row before safe mode */

enum checkpoint {                        /* boot milestones, in order */
	CP_RESET = 1, CP_CLOCKS, CP_SDRAM, CP_FS_MOUNT, CP_NET_UP, CP_APP_RUNNING,
};

struct breadcrumbs {
	uint32_t magic;
	uint32_t boot_count;
	uint32_t wdg_in_a_row;
	uint32_t checkpoint;                 /* furthest milestone reached this boot */
	uint32_t last_checkpoint;            /* ... and in the previous boot */
	uint32_t last_csr;                   /* RCC->CSR of this boot */
	uint32_t sum;                        /* checksum of the words above */
};

/* .noinit: placed in RAM but neither copied from flash nor zeroed by the startup code */
__attribute__((section(".noinit"))) static struct breadcrumbs crumbs;

static uint32_t crumbs_sum(const struct breadcrumbs *b)
{
	const uint32_t *w = (const uint32_t *)b;
	uint32_t s = 0x5A5A5A5Au;
	for (size_t i = 0; i < offsetof(struct breadcrumbs, sum) / 4; i++)
		s = (s << 5 | s >> 27) ^ w[i];   /* rotate-xor: cheap, catches random RAM */
	return s;
}

static void crumbs_seal(void) { crumbs.sum = crumbs_sum(&crumbs); }

void checkpoint(enum checkpoint cp)
{
	crumbs.checkpoint = cp;
	crumbs_seal();
}

/* Call first thing in main(), before anything that can hang. Returns true for safe mode. */
bool crumbs_on_boot(void)
{
	uint32_t csr = RCC->CSR;
	RCC->CSR |= RCC_CSR_RMVF;            /* clear the reset flags for next time */

	if (crumbs.magic != CRUMB_MAGIC || crumbs.sum != crumbs_sum(&crumbs) ||
	    (csr & (RCC_CSR_PORRSTF | RCC_CSR_BORRSTF))) {
		crumbs = (struct breadcrumbs){ .magic = CRUMB_MAGIC };  /* cold start: RAM is random */
	}
	crumbs.boot_count++;
	crumbs.last_checkpoint = crumbs.checkpoint;
	crumbs.last_csr = csr;
	if (csr & (RCC_CSR_IWDGRSTF | RCC_CSR_WWDGRSTF))
		crumbs.wdg_in_a_row++;
	checkpoint(CP_RESET);
	return crumbs.wdg_in_a_row >= SAFE_MODE_AFTER;
}

/* Call once the system has run long enough to count as a good boot (e.g. 60 s). */
void crumbs_boot_ok(void)
{
	crumbs.wdg_in_a_row = 0;
	checkpoint(CP_APP_RUNNING);
}
```

The section must be outside `.bss` and marked `NOLOAD` in the linker script, so it is neither zeroed
nor given flash contents:

```ld
.noinit (NOLOAD) :
{
    . = ALIGN(4);
    *(.noinit .noinit.*)
    . = ALIGN(4);
} > RAM
```

How to read the record:

- After a watchdog reset, `last_checkpoint` names the milestone the previous boot reached. If it says
  `CP_SDRAM` every time, the hang is between SDRAM init and mounting the filesystem.
- `wdg_in_a_row` turns a reset loop into **safe mode**: after three watchdog resets, skip the optional
  subsystems, start only what is needed to report and receive an update, and report the record.
- Power-on and brown-out invalidate the record, because SRAM contents are not retained without power.
  A bad checksum catches random RAM after a cold start and corruption by a runaway write.

Extend the same record with the stacked PC and fault status registers from the HardFault handler, and
with the ID of the task that missed its watchdog check-in. The handler side is shown in
[HardFault Analysis](/lessons/hardfault-analysis#step-3-make-the-handler-useful-in-the-field).

**Feed the watchdog by progress, not by time.** A common reset loop: the first boot after a power loss
runs a filesystem check that takes 12 s, the watchdog timeout is 8 s, and only the main loop feeds it.
The device resets during every check, which never completes. Either feed from the long operation's own
progress callback, or lengthen the timeout during boot where the hardware allows it (the window
watchdog cannot be reconfigured once started on many MCUs; the independent watchdog's prescaler can
be changed before it is started).

## The same idea on Linux systems

- **pstore/ramoops** keeps the kernel log of a panic or oops in a reserved RAM region across a warm
  reset. After reboot it appears under `/sys/fs/pstore/` (`dmesg-ramoops-0`, `console-ramoops-0`). It is
  configured with a `reserved-memory` node:

```dts
reserved-memory {
	#address-cells = <2>;
	#size-cells = <2>;
	ranges;

	ramoops@8f000000 {
		compatible = "ramoops";
		reg = <0x0 0x8f000000 0x0 0x100000>;
		record-size = <0x20000>;     /* panic/oops dumps */
		console-size = <0x20000>;    /* last kernel console output */
		pmsg-size = <0x20000>;       /* user-space messages via /dev/pmsg0 */
	};
};
```

- **U-Boot's boot counter** (`CONFIG_BOOTCOUNT_LIMIT`) increments a counter that survives the reset
  (in RTC registers, SRAM or the environment) at every boot. When it exceeds the `bootlimit` variable,
  U-Boot runs `altbootcmd`, typically the previous A/B slot, instead of `bootcmd`. User space clears
  the counter once the system is healthy. This is the Linux equivalent of `wdg_in_a_row`, and the basis
  of the trial-boot scheme in [Bootloaders and OTA Updates](/lessons/bootloaders-and-ota#trial-boot-and-rollback).
- The kernel's **hardware watchdog** (`/dev/watchdog`, systemd's `RuntimeWatchdogSec=`) resets a hung
  system. Look at `last_checkpoint`-style evidence (pstore, the journal of the previous boot with
  `journalctl -b -1`) before assuming the cause.

## DRAM, clock and power-sequencing failures

These look like software bugs because they produce crashes at random addresses.

| Area | Typical symptom | How to confirm |
|---|---|---|
| **DRAM** configuration or training | hang right after the first-stage banner; random crashes that move when code changes; failures only when warm | DRAM training log at high verbosity; a memory test from the first stage before loading anything big (U-Boot `mtest`, a walking-ones test on data and address lines); test at temperature extremes |
| **Clock** start-up | boot only fails cold, or on some boards; hang in the clock set-up loop | crystal on a scope (amplitude and start-up time); time-out and fall back to the internal oscillator with a reported error instead of looping forever |
| **Flash wait states** | hard fault or garbage instructions right after switching to the PLL | wait states must be raised **before** the clock goes up, and lowered after it goes down |
| **Power sequencing** | some boards fail at power-on, a reset fixes them; brown-out flags | scope every rail together with the reset line during power-up: order, ramp time, and reset released only after all rails are good |
| **Brown-out under load** | resets when the radio transmits or a motor starts | supply on a scope triggered by the reset line; the brown-out flag set |

When a failure follows temperature, a particular board, or a supply change, believe the physics.
Software bugs do not care how warm the board is.

## Debug this

*A gateway resets roughly every 9 seconds after a field update, forever. The reset-cause register says
independent watchdog. On the bench with a debugger attached, it boots fine. Breadcrumbs show
`last_checkpoint = CP_FS_MOUNT` on every reset.*

Diagnosis: the boot reaches the filesystem mount and never gets further, and it is the watchdog that
ends it. The update changed the filesystem layout, so the first mount runs a long consistency check
and journal replay. On the bench the debugger halts the watchdog: many MCUs freeze the IWDG when the
core is halted, controlled by a DBGMCU freeze bit that debug tools set. So the check completes there,
while in the field the watchdog cuts it off at the same point every time. Fix: feed the watchdog from
the mount's progress callback, or run the check in a mode that resumes where it stopped. Add the
safe-mode path, so the device can still report and accept a fix. Confirm on the bench by clearing the
debug freeze bit, or by running without the debugger attached.

## Interview answer

> **"A board doesn't boot. How do you approach it?"**
> "First I find the stage, because every stage has different causes. Is anything happening at all? I
> check power rails and their order, the reset line, the crystal and the boot straps on a scope. Then
> does the core run my code? A GPIO toggle in the reset handler, or attaching the debugger without
> resetting, tells me where the PC is. Then I look at which banner printed last: ROM, first stage,
> second stage, kernel, using earlycon and initcall_debug for the kernel. A hang after the first-stage
> banner points to DRAM. After 'Starting kernel', it's usually the device tree or console. For reset
> loops I read the reset cause, and I make sure the next failure leaves evidence: a no-init RAM record
> with a checksum, the last checkpoint reached, the fault registers and a count of watchdog resets in a
> row, which drops the device into a safe mode instead of looping. On Linux that role is played by
> pstore/ramoops and U-Boot's boot counter. And if the failure depends on temperature or on one board,
> I treat it as hardware until a measurement says otherwise."

## References

- ST RM0090, *STM32F405/407 reference manual*: "Reset and clock control (RCC)" (reset flags, clock
  switching), "Independent watchdog (IWDG)" and "Debug support (DBG)" (watchdog freeze in debug).
- Arm, *Armv7-M Architecture Reference Manual* (DDI 0403): reset behaviour and the vector table.
- Linux kernel `Documentation/admin-guide/ramoops.rst`, `Documentation/admin-guide/kernel-parameters.txt`
  (`earlycon`, `keep_bootcon`, `initcall_debug`) and `Documentation/devicetree/bindings/reserved-memory/ramoops.yaml` (v6.17).
- U-Boot documentation, "Boot Count Limit" (`doc/api/bootcount.rst` and `CONFIG_BOOTCOUNT_LIMIT`).
