## Interrupts on Cortex-M

An interrupt lets a peripheral demand the CPU's attention. On ARM Cortex-M the **NVIC** (Nested
Vectored Interrupt Controller) manages up to hundreds of external interrupt lines plus the core
exceptions (Reset, NMI, HardFault, SysTick, PendSV, SVCall).

## The vector table

At reset the core reads the **vector table** (by default at address 0x00000000, relocatable via
`SCB->VTOR`):

| Offset | Entry |
|---|---|
| 0x00 | Initial main stack pointer |
| 0x04 | Reset handler |
| 0x08 | NMI |
| 0x0C | HardFault |
| … | other core exceptions |
| 0x40+ | external IRQ0, IRQ1, … |

Each entry holds a handler address. Because the hardware stacks R0–R3, R12, LR, PC and xPSR on entry,
an ISR can be an ordinary C function:

```c
volatile uint32_t ticks;

void SysTick_Handler(void) {
    ticks++;
}
```

## Enabling an interrupt — three layers

1. **Peripheral**: enable the specific event (e.g. UART "RX not empty" interrupt enable bit).
2. **NVIC**: `NVIC_EnableIRQ(USART2_IRQn);` and set a priority with `NVIC_SetPriority`.
3. **Core**: interrupts globally enabled (PRIMASK clear — `__enable_irq()`).

Missing any layer means the handler never runs — the most common "my ISR doesn't fire" bug.

## Priorities and nesting

Lower numeric priority = **more urgent**. A higher-priority interrupt can preempt a running lower-priority
ISR (nesting). Priority bits are split into *group (preempt)* and *sub-priority* fields via
`NVIC_SetPriorityGrouping`; sub-priority only breaks ties between pending interrupts, it never preempts.

Cortex-M optimizations reduce latency: **tail-chaining** (back-to-back ISRs skip the unstack/restack)
and **late arrival** (a higher-priority IRQ arriving during stacking is served first).

## Writing good ISRs

- **Keep them short**: acknowledge the source, move data to a buffer, set a flag, return. Defer heavy
  work to the main loop or an RTOS task.
- **Clear the interrupt flag** in the peripheral, or the ISR re-enters forever. On some parts the clear
  must complete before return — read the register back or use `__DSB()`.
- Shared variables are `volatile`; multi-byte shared data needs a critical section or lock-free ring
  buffer (single producer / single consumer).
- Never block (no `printf` over a slow UART, no waiting on mutexes). In FreeRTOS use the `...FromISR`
  APIs and respect `configMAX_SYSCALL_INTERRUPT_PRIORITY`.

## Critical sections

```c
uint32_t primask = __get_PRIMASK();
__disable_irq();
/* touch shared state */
__set_PRIMASK(primask);   // restores previous state — safe to nest
```

On Cortex-M3 and above, `BASEPRI` can mask only interrupts below a priority threshold, leaving
urgent ones live.

## References

- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), the exception model and the NVIC.
- Arm, *Cortex-M4 Devices Generic User Guide* (DUI 0553), "Nested Vectored Interrupt Controller".
- Arm, *CMSIS-Core* documentation, "Interrupts and Exceptions (NVIC)".
