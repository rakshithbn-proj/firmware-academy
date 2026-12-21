## What the interviewer wants to see

"Our device resets a few times a week in the field. How would you find out why?" There is no single right
answer, and the interviewer knows it. They are watching **how you think**: do you gather evidence before
guessing, rank hypotheses, choose cheap experiments first, and know which tool answers which question?
Senior candidates also talk about **communication** (what you'd tell the team and the customer) and
**prevention** (what you'd change so this class of bug is caught earlier next time).

## A framework to use out loud

1. **Clarify the symptom.** What exactly happens, how often, since when, on how many units? What changed
   recently (firmware, hardware revision, supplier, customer usage)? Is it reproducible?
2. **Collect evidence before theorising.** Reset cause, crash records, logs, field return units,
   environmental data (temperature, supply voltage), and the firmware version on affected units.
3. **List hypotheses and rank them** by likelihood and by how cheap they are to test. Say why each one
   fits or doesn't fit the evidence.
4. **Design experiments that split the hypothesis space**: an experiment whose outcome is the same under
   every hypothesis tells you nothing.
5. **Fix the root cause, verify it, and confirm** in the field that the symptom has gone (the reset counter
   stops increasing), not just that a test passes.
6. **Prevent recurrence**: a regression test, a new assertion or monitor, a design rule, a review checklist
   item.

Narrate this structure even if the scenario is short; it shows you'd be safe to leave alone with a hard
problem.

## Scenario: "the device resets in the field"

Start with **why it reset**. Almost every microcontroller latches a reset cause in a register: power-on,
brown-out, external pin, watchdog, software request, lockup. Read and log it at every boot, then clear it.
Each cause points somewhere different:

| Reset cause | First suspects |
|---|---|
| Brown-out | Supply droop under load (radio transmit, motor start), weak battery, bad connector |
| Watchdog | Code stuck in a loop, deadlock, an ISR storm starving the watchdog task, a long flash erase |
| Lockup or hard fault followed by software reset | Invalid memory access, stack overflow, bad function pointer, unaligned access |
| External pin | Noise on the reset line, an external supervisor chip, a user or test fixture |
| Power-on | Real power loss: the battery or harness, not the firmware |

If faults are possible, make the firmware **record the crash** so the next boot can report it. On Cortex-M,
the hardware pushes r0–r3, r12, lr, pc and xPSR onto the active stack when an exception occurs, and the
fault status registers say what kind of fault happened:

```c
#define CRASH_MAGIC 0xC4A5D00Du

struct crash_record {
    uint32_t magic;
    uint32_t pc, lr, psr;              /* from the stacked exception frame */
    uint32_t cfsr, hfsr, mmfar, bfar;  /* fault status and address registers */
    uint32_t check;                    /* so random RAM after power-up isn't trusted */
};

/* In RAM that the startup code doesn't zero, so it survives a reset (not a power cycle). */
NOINIT struct crash_record crash;

static uint32_t record_check(const struct crash_record *r)
{
    const uint32_t *w = (const uint32_t *)r;
    uint32_t c = 0x5A5A5A5Au;
    for (unsigned i = 0; i < offsetof(struct crash_record, check) / 4u; i++)
        c = (c << 5 | c >> 27) ^ w[i];
    return c;
}

/* Called from the HardFault handler with a pointer to the stacked frame:
 * r0, r1, r2, r3, r12, lr, pc, xpsr. */
void hardfault_c(const uint32_t *frame)
{
    crash.pc = frame[6];
    crash.lr = frame[5];
    crash.psr = frame[7];
    crash.cfsr = SCB_CFSR;
    crash.hfsr = SCB_HFSR;
    crash.mmfar = SCB_MMFAR;
    crash.bfar = SCB_BFAR;
    crash.magic = CRASH_MAGIC;
    crash.check = record_check(&crash);
    system_reset();                    /* or halt here if a debugger is attached */
}

/* At boot: copy out a valid record (to log or send it) and clear it. */
int crash_take(struct crash_record *out)
{
    int valid = crash.magic == CRASH_MAGIC && crash.check == record_check(&crash);
    if (valid)
        *out = crash;
    crash.magic = 0;
    return valid;
}
```

`NOINIT` expands to a section attribute such as `__attribute__((section(".noinit")))`, which the linker
script places in RAM that the startup code doesn't clear. `SCB_CFSR` and the others are the System Control
Block registers at `0xE000ED28`, `0xE000ED2C`, `0xE000ED34` and `0xE000ED38`.

The handler that finds the frame checks bit 2 of the exception return value in `lr` to see whether the main
or process stack was in use:

```c
/* Cortex-M3/M4/M7: find which stack the fault used (bit 2 of EXC_RETURN in lr). */
__attribute__((naked)) void HardFault_Handler(void)
{
    __asm volatile(
        "tst lr, #4        \n"
        "ite eq            \n"
        "mrseq r0, msp     \n"
        "mrsne r0, psp     \n"
        "b hardfault_c     \n");
}
```

With the faulting `pc` and the map file or `addr2line`, you know the function and line. `CFSR` tells you
whether it was a bus fault (with `BFAR` holding the bad address if its valid bit is set), a memory
management fault, or a usage fault such as an undefined instruction or a divide by zero. The check word
matters: after a power cycle the RAM contents are random, and a record that happens to start with the magic
number must not be reported as a crash.

Then talk about the **watchdog**: a watchdog reset with no fault record suggests a hang rather than a
crash. Keep a small "breadcrumb" record in the same no-init RAM (the last state machine state, the task that
last ran, a timestamp) and you can see where it was stuck.

## Scenario: "it works in debug builds but fails in release"

Optimisation changes timing and code layout, and exposes code that was never correct:

- **Missing `volatile`** on a flag shared with an ISR or a hardware register: the optimiser keeps the value
  in a register and the loop never sees the change.
- **Undefined behaviour**: signed overflow, out-of-bounds access, uninitialised variables, strict aliasing
  violations. At `-O0` it "worked" by accident.
- **Timing**: a delay loop that the optimiser removed, or a peripheral that needed more time between
  accesses than the faster code now gives it.
- **Stack usage** differs between builds; so does inlining.

Approach: build release with debug information, compare behaviour with optimisations changed per file to
bisect, turn on `-Wall -Wextra`, run the logic in host tests with sanitizers (UBSan, ASan), and read the
generated assembly around the failure.

## Scenario: "an I²C sensor stops responding after hours"

Gather: does the bus stay low (SDA held by the slave)? Does a reset of the MCU alone fix it, or only a power
cycle? Likely causes: a transaction interrupted mid-byte (by a reset or a timeout) leaves the slave driving
SDA low, waiting for clocks; noise or slow edges from weak pull-ups; a missing timeout so the driver waits
forever. Fixes include the standard **bus recovery** (toggle SCL up to nine times until SDA is released, then
send a STOP), timeouts on every transaction, correctly sized pull-ups, and checking with a logic analyser.

## Scenario: "random memory corruption"

Suspects: **stack overflow** (fill the stack with a pattern at boot and check the high-water mark; put an MPU
guard region below the stack), **buffer overruns** (a length from a message used without checking),
**DMA** writing into a buffer that was reused or went out of scope, **use after free**, and **ISR races**.
Tools: a data watchpoint on the corrupted variable (the debugger uses the core's DWT comparators, so the
CPU halts at the write that changes it), canaries around buffers, the MPU, and running the code in host
tests with AddressSanitizer.

## Scenario: "the battery drains in days instead of months"

Measure first: a current profile over time (a power analyser, or a shunt and oscilloscope) shows whether the
device never sleeps, sleeps but too shallowly, or wakes too often. Common causes: a peripheral clock or an
LDO left on, floating GPIO inputs (which draw current in the input buffer), a pull-up fighting an external
pull-down, a debug interface keeping the core powered, a wake-up source firing repeatedly, or a radio
retrying a failed connection.

## Communicating

Finish each scenario by saying what you'd report: the root cause with evidence, the fix and how it was
verified, which units or versions are affected, and what was added to catch it earlier next time. In a
behavioural round, the same story becomes an example of ownership.

## Common mistakes in these interviews

- Jumping to a fix ("I'd add a delay") before any evidence.
- Naming tools without saying what question each answers.
- Ignoring the hardware: supply, signal integrity and temperature cause many "firmware" bugs.
- Forgetting the field: how you get data from devices you can't attach a debugger to.

## References

- D. J. Agans, *Debugging: The 9 Indispensable Rules for Finding Even the Most Elusive Software and Hardware Problems* (AMACOM, 2002).
- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), fault status registers (CFSR, HFSR, MMFAR, BFAR).
- NXP, *UM10204: I²C-bus specification and user manual* (recovering a bus held low by a slave: bus clear).
