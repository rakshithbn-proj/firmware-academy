## One architecture, several cores

Arm licenses the Cortex-M cores to chip vendors (ST, NXP, Nordic, Microchip, Infineon, …), who add
memory, clocks and peripherals around them. Everything inside the core works the same way whichever
vendor built the chip: the register set, the exception model, the NVIC, SysTick and the debug logic.
Learn the core once and you can read any vendor's reference manual.

| Core | Architecture | Notable features |
|---|---|---|
| Cortex-M0 / M0+ | Armv6-M | Smallest and lowest power; Thumb subset; no hardware divide; up to 32 IRQs with 4 priority levels; M0+ adds an optional MPU and VTOR |
| Cortex-M3 | Armv7-M | Full Thumb-2; hardware divide; up to 240 IRQs; `BASEPRI`; optional MPU |
| Cortex-M4 | Armv7E-M | M3 plus DSP instructions (SIMD, saturating maths, single-cycle MAC) and an optional single-precision FPU |
| Cortex-M7 | Armv7E-M | Dual-issue 6-stage pipeline; optional instruction/data caches and TCM; optional double-precision FPU |
| Cortex-M23 | Armv8-M Baseline | M0+ class with optional TrustZone |
| Cortex-M33 | Armv8-M Mainline | M4 class with optional TrustZone, stack-limit registers and an improved MPU |
| Cortex-M55 / M85 | Armv8.1-M | Helium vector extension (MVE) for DSP and machine learning |

Most features are *optional*: a vendor may ship an M4 without the FPU or an M33 without TrustZone.
The datasheet says what your part actually has. The CPUID register (`SCB->CPUID`) identifies the
core and revision at run time.

## The register set

Cortex-M is a load-store architecture: arithmetic works only on registers, and memory is reached
with explicit loads and stores.

| Register | Role |
|---|---|
| R0–R3 | Arguments and return value (AAPCS); caller-saved |
| R4–R11 | Callee-saved: a function that uses them must restore them |
| R12 | Scratch (IP), caller-saved |
| R13 (SP) | Stack pointer: **two banked copies**, MSP and PSP |
| R14 (LR) | Return address, or a special `EXC_RETURN` value inside a handler |
| R15 (PC) | Program counter |
| xPSR | Flags (APSR), current exception number (IPSR), Thumb bit (EPSR) |
| PRIMASK, FAULTMASK, BASEPRI | Interrupt masking (FAULTMASK and BASEPRI are not on Armv6-M) |
| CONTROL | Privilege of thread mode, which stack thread mode uses, FPU context active |

The two stack pointers are the key to RTOS support:

- **MSP** (main stack pointer) is loaded from the first vector table entry at reset. Exception
  handlers always use it.
- **PSP** (process stack pointer) is what an RTOS gives each task. A context switch only has to swap
  PSP, while interrupts keep running on the one MSP. Task stacks then never need room for the worst
  case of nested interrupts.

## Thread mode, handler mode and privilege

The core is always in one of two **modes**:

- **Handler mode** while running an exception or interrupt handler. Always privileged, always on MSP.
- **Thread mode** otherwise. It may be privileged or unprivileged, and may use MSP or PSP, as set by
  `CONTROL`.

Out of reset the core is in privileged thread mode using MSP, which is how bare-metal code runs.
An RTOS typically moves tasks to PSP and, if it uses the MPU, drops them to unprivileged:

```c
__set_PSP((uint32_t)&task_stack[STACK_WORDS]);  /* top of the task stack (stacks grow down) */
__set_CONTROL(__get_CONTROL() | CONTROL_SPSEL_Msk | CONTROL_nPRIV_Msk);
__ISB();  /* make sure following instructions see the new CONTROL value */
```

Unprivileged code cannot write `CONTROL`, mask interrupts or touch the System Control Space (NVIC,
SCB, SysTick, MPU). It cannot raise its own privilege either: the only way back is an exception. That
is what `SVC` (supervisor call) is for. The task executes `svc #n`, the SVCall handler runs in handler
mode, checks the request and does the privileged work.

## Exception entry and EXC_RETURN

On exception entry the hardware pushes R0–R3, R12, LR, PC and xPSR onto the current stack, writes a
special value into LR and jumps to the handler. Returning is an ordinary `bx lr`: the core recognises
the `EXC_RETURN` pattern and unstacks.

| EXC_RETURN | Returns to | Stack |
|---|---|---|
| `0xFFFFFFF1` | Handler mode (a nested exception) | MSP |
| `0xFFFFFFF9` | Thread mode | MSP |
| `0xFFFFFFFD` | Thread mode | PSP |

With the FPU in use, the variants ending in `E1`, `E9` and `ED` mean a floating-point frame was
stacked as well. Reading LR at the start of a fault handler tells you which stack holds the crashed
context, which the HardFault lesson relies on.

## Thumb only

Cortex-M executes only the Thumb instruction set: 16-bit instructions plus the 32-bit Thumb-2
encodings (Armv6-M has just a handful of those). There is no Arm (A32) state. Because of that,
every code address used in a branch has bit 0 set, the "Thumb bit". Vector table entries and function
pointers are odd numbers, such as `0x08000195` for a function at `0x08000194`. The toolchain sets the
bit for you. A hand-built pointer with bit 0 clear makes the core try to enter Arm state and fault:
a UsageFault (INVSTATE) on Armv7-M, a HardFault on Armv6-M.

## Choosing a core

- Battery sensor node, simple control: **M0+** or **M23**.
- General-purpose MCU, motor control, audio filters: **M4** with FPU, or **M33** if you need
  TrustZone for key storage or a secure bootloader.
- High-rate DSP, graphics, fast control loops: **M7** (remember its cache and DMA coherency rules).
- On-device ML inference: **M55** or **M85** with Helium, often with an Ethos NPU alongside.

## References

- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403) and *Armv8-M Architecture Reference Manual* (DDI 0553).
- Arm, *Cortex-M4 Devices Generic User Guide* (DUI 0553): registers, modes and exception entry.
- J. Yiu, *The Definitive Guide to ARM Cortex-M3 and Cortex-M4 Processors*, 3rd edition (Newnes, 2014).
