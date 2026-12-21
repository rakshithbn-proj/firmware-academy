## A HardFault is a message, not a mystery

When a Cortex-M3/M4/M7 core hits something it cannot do, such as an invalid memory access, an
undefined instruction or a divide by zero (if trapping is enabled), it raises a fault exception. If
the specific handler (MemManage, BusFault, UsageFault) is disabled, or the fault happens inside a
fault handler, it **escalates** to HardFault. The default `HardFault_Handler` is an infinite loop, so
the device just freezes.

But at the moment of the fault, the core has recorded **what** went wrong in status registers and
**where** in the stacked registers. Reading them turns most HardFaults into a one-line diagnosis.

(Cortex-M0/M0+ have no fault status registers. Only the stacked PC is available there.)

## Step 1: what kind of fault? The status registers

| Register | Address | Tells you |
|---|---|---|
| **CFSR** | `0xE000ED28` | Configurable Fault Status: three sub-registers in one word |
| ├ MMFSR | bits 7:0 | MemManage: MPU violation or execute-never region |
| ├ BFSR | bits 15:8 | BusFault: a bus error on a data or instruction access |
| └ UFSR | bits 31:16 | UsageFault: undefined instruction, invalid state, unaligned, divide by zero |
| **HFSR** | `0xE000ED2C` | `FORCED` (bit 30): a configurable fault escalated to HardFault |
| **MMFAR** | `0xE000ED34` | Faulting address, valid if `MMARVALID` (CFSR bit 7) is set |
| **BFAR** | `0xE000ED38` | Faulting address, valid if `BFARVALID` (CFSR bit 15) is set |

Common bit patterns and their usual causes:

- **BFSR `PRECISERR` + `BFARVALID`**: a load or store to an invalid address, which is in BFAR. A
  value like `0x00000004` means a NULL struct pointer: the code read field 1 of a struct at address 0.
- **BFSR `IMPRECISERR`**: a buffered *write* failed. The stacked PC points a few instructions
  *after* the culprit, because the write completed later. Disabling write buffering (on Cortex-M3/M4,
  `DISDEFWBUF` in `SCnSCB->ACTLR`) makes these faults precise while debugging.
- **UFSR `INVSTATE`**: an attempt to execute in ARM state. Usually a branch to a function pointer
  with bit 0 clear: a corrupted pointer, or a jump into data.
- **UFSR `UNDEFINSTR`**: executing garbage, often after jumping through a corrupted pointer or
  returning to a smashed return address.
- **UFSR `DIVBYZERO` / `UNALIGNED`**: only if trapping is enabled in `SCB->CCR`. Enabling both in
  development turns silent bugs into immediate faults.
- **MMFSR `MSTKERR` / BFSR `STKERR`**: the fault happened while *stacking* the exception frame. The
  stack pointer was already outside valid memory, which usually means a stack overflow.

## Step 2: where? The stacked frame

On exception entry, the hardware pushes eight words onto the stack that was active (MSP or PSP):

```text
SP + 0x00  R0
SP + 0x04  R1
SP + 0x08  R2
SP + 0x0C  R3
SP + 0x10  R12
SP + 0x14  LR    ← return address of the function that was running
SP + 0x18  PC    ← the instruction that faulted (or the next one, for imprecise faults)
SP + 0x1C  xPSR
```

Which stack? Bit 2 of the `EXC_RETURN` value in LR at handler entry tells you: 1 means the frame
is on PSP (a task was running), 0 means MSP (main code or an interrupt). The handler needs a small
assembly shim to pass the correct pointer to C:

```c
__attribute__((naked)) void HardFault_Handler(void)
{
    __asm volatile(
        "tst lr, #4        \n"
        "ite eq            \n"
        "mrseq r0, msp     \n"
        "mrsne r0, psp     \n"
        "b hardfault_c     \n");
}

typedef struct { uint32_t r0, r1, r2, r3, r12, lr, pc, xpsr; } frame_t;

void hardfault_c(const frame_t *f)
{
    fault_record_t *rec = &g_fault_record;          /* in a .noinit section */
    rec->magic = FAULT_MAGIC;
    rec->pc    = f->pc;
    rec->lr    = f->lr;
    rec->cfsr  = SCB->CFSR;
    rec->hfsr  = SCB->HFSR;
    rec->mmfar = SCB->MMFAR;
    rec->bfar  = SCB->BFAR;
    __DSB();
    NVIC_SystemReset();                             /* or __BKPT(0) in a debug build */
}
```

Map the PC back to source:

```sh
arm-none-eabi-addr2line -e build/app.elf -f -C 0x08001a3c
# uart_write
# src/uart.c:142
```

The stacked LR gives the caller, which is often enough to see how execution got there. This is why
you keep the ELF for every release: without it, `0x08001a3c` means nothing.

## Step 3: make the handler useful in the field

A frozen device tells you nothing. A good fault handler:

1. **Captures** PC, LR, xPSR, the four status registers and, if possible, the current task name.
2. **Stores** them in RAM that survives reset (a `.noinit` section with a magic number), or in a
   reserved flash page.
3. **Resets** the device so it returns to service.
4. **Reports** the record on the next boot: log it, send it with telemetry, then clear the magic.

Keep the handler minimal and self-contained. The system is already broken: the stack may be invalid,
the heap corrupt, the RTOS state inconsistent. Do not call `printf`, take locks or allocate. If the
fault may have been caused by stack overflow, run the handler on a known-good stack (MSP, with its
own reserved region) and copy the frame from the faulting stack only after checking that its address
is in RAM.

## A worked example

A field unit reports `CFSR = 0x00008200`, `BFAR = 0x0000000C`, `PC = 0x0800_31C4`.

- `0x8200` → BFSR bits 15 (`BFARVALID`) and 9 (`PRECISERR`): a precise data bus error at a known
  address.
- `BFAR = 0x0C` → a read at offset 12 from a NULL pointer.
- `addr2line 0x080031C4` → `sensor_poll()` reading `dev->config->rate`.

The fix: `dev->config` can be NULL when the sensor failed to probe at boot. The record pointed
straight at the line, from a device thousands of kilometres away.

**Going deeper:** finding the corruption that caused the fault, with watchpoints, sanitizers and stack guards, is in [Debugging Memory Corruption](/lessons/memory-corruption-debugging).

## References

- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), fault handling and the fault status registers (CFSR, HFSR, MMFAR, BFAR).
- Arm, *Cortex-M4 Devices Generic User Guide* (DUI 0553), "Fault handling".
- J. Yiu, *The Definitive Guide to ARM Cortex-M3 and Cortex-M4 Processors*, 3rd edition (Newnes, 2014).
