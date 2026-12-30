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

## Pending, active and what happens while disabled

Each external interrupt has two state bits in the NVIC: **pending** (the request has been seen and not
yet taken) and **active** (its handler is running, or was preempted). The NVIC latches a request as
pending even while that IRQ is disabled. So an event that happened during initialisation fires the
moment you call `NVIC_EnableIRQ`, sometimes before the driver's state is ready. Clear stale requests in
the peripheral first, then `NVIC_ClearPendingIRQ()`, then enable.

The source type matters too. Most peripheral interrupts are **level** signals: the request stays
asserted until software clears the cause in the peripheral, and the NVIC re-pends it on exception
return if it is still asserted. A **pulse** source pends once per edge, and a second pulse that arrives
while the IRQ is already pending is merged with the first and lost. In the debugger, `NVIC->ISPR` and
`NVIC->IABR` (or your IDE's NVIC view) show exactly which IRQs are pending and active.

## Priorities and nesting

Lower numeric priority = **more urgent**. A higher-priority interrupt can preempt a running lower-priority
ISR (nesting). Priority bits are split into *group (preempt)* and *sub-priority* fields via
`NVIC_SetPriorityGrouping`; sub-priority only breaks ties between pending interrupts, it never preempts.

### The priority encoding trap

Each IRQ has an 8-bit priority field, but a part implements only its top `__NVIC_PRIO_BITS` bits (4 on
STM32F4, 3 on many others). The unimplemented low bits read as zero. CMSIS `NVIC_SetPriority(irq, 6)`
shifts for you and writes `6 << 4 = 0x60`. Code that writes the register directly does not:

| What you write | Byte stored (4 bits) | Effective priority |
|---|---|---|
| `NVIC_SetPriority(USART2_IRQn, 6)` | `0x60` | 6 |
| `NVIC->IP[USART2_IRQn] = 6` | `0x00` (low bits dropped) | **0, the most urgent** |
| `NVIC->IP[USART2_IRQn] = 6 << 4` | `0x60` | 6 |

The same trap applies to `BASEPRI` and to RTOS thresholds: FreeRTOS's
`configMAX_SYSCALL_INTERRUPT_PRIORITY` is the shifted value, while `NVIC_SetPriority` takes the
unshifted one. An ISR that calls `...FromISR` APIs must end up numerically at or above that threshold.
On a Cortex-M3/M4 port, FreeRTOS's `configASSERT` checks this in `vPortValidateInterruptPriority()`; enable it.

The groups split the implemented bits. With 4 bits and `NVIC_SetPriorityGrouping(3)` (STM32 HAL's
`NVIC_PRIORITYGROUP_4`), all four bits are preemption priority and there is no sub-priority, which is
the setting most RTOS ports expect.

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

## A worked example: UART receive into a ring buffer

All three enable layers, a pending clear, and an ISR that clears every source it handles. Compiled with
clang for Cortex-M4 against the STM32F407 CMSIS headers (`-Wall -Wextra`, no warnings):

```c
#include <stdint.h>
#include "stm32f4xx.h"

#define RX_SIZE 256u                       /* power of two */
static uint8_t rx_buf[RX_SIZE];
static volatile uint32_t rx_head;          /* written only by the ISR  */
static volatile uint32_t rx_tail;          /* written only by the main loop */
static volatile uint32_t rx_overruns;

void uart2_rx_init(void)
{
    USART2->CR1 |= USART_CR1_RXNEIE;               /* 1. peripheral */
    NVIC_SetPriority(USART2_IRQn, 6);              /* 2. NVIC: CMSIS shifts 6 into the top bits */
    NVIC_ClearPendingIRQ(USART2_IRQn);             /*    drop anything latched while disabled */
    NVIC_EnableIRQ(USART2_IRQn);
    /* 3. core: PRIMASK is clear after reset unless startup code set it */
}

void USART2_IRQHandler(void)
{
    uint32_t sr = USART2->SR;                      /* read SR first ...                     */
    if (sr & (USART_SR_RXNE | USART_SR_ORE)) {
        uint8_t b = (uint8_t)USART2->DR;           /* ... then DR: clears RXNE and ORE      */
        if (sr & USART_SR_ORE)
            rx_overruns++;
        uint32_t head = rx_head;
        /* ORE alone: DR still holds the last byte, already stored. Buffer full: drop the byte. */
        if ((sr & USART_SR_RXNE) && head - rx_tail < RX_SIZE) {
            rx_buf[head % RX_SIZE] = b;
            __DMB();                               /* data before index, also for a DMA or 2nd core */
            rx_head = head + 1;
        }
    }
}

int uart2_getc(void)
{
    uint32_t tail = rx_tail;
    if (tail == rx_head)
        return -1;
    __DMB();
    int c = rx_buf[tail % RX_SIZE];
    rx_tail = tail + 1;
    return c;
}
```

Three details carry the design:

- **Read SR, then DR.** On the STM32F4 USART, reading DR clears RXNE, and the sequence "read SR, then
  read DR" also clears the **overrun** flag ORE. ORE raises the same interrupt when RXNEIE is set, so an
  ISR that tests only RXNE leaves ORE set and is re-entered forever: an interrupt storm that starves the
  main loop.
- **Single producer, single consumer.** The ISR writes only `rx_head` and the main loop writes only
  `rx_tail`, so no lock is needed. Why this is safe, and the ordering it relies on, is in
  [Lock-Free Data Structures](/lessons/lock-free-programming#spsc-ring-buffer-wait-free-with-two-indices).
- **The ISR never blocks and never waits.** A full buffer drops the byte (counting it would be the next
  improvement); it does not spin until the main loop catches up, because the main loop cannot run
  while the ISR spins.

## Critical sections

```c
uint32_t primask = __get_PRIMASK();
__disable_irq();
/* touch shared state */
__set_PRIMASK(primask);   // restores previous state — safe to nest
```

On Cortex-M3 and above, `BASEPRI` can mask only interrupts below a priority threshold, leaving
urgent ones live.

## Debug this

> After a noise burst on the RS-485 line, a board stops responding. The watchdog does not reset it.
> Halting the debugger always lands in `USART2_IRQHandler`.

1. **Always in one ISR means a storm, not a hang.** The handler returns, and the NVIC takes it again
   immediately because the source is still asserted. The watchdog is fed from a timer interrupt of
   higher priority, so the storm does not stop the watchdog.
2. **Look at the peripheral, not the code.** In the register view, USART2 `SR` shows ORE (or FE/NE) set
   with RXNE clear. The handler only handles RXNE, so nothing clears the cause.
3. **Confirm with the NVIC.** `NVIC->IABR` shows USART2 active; `ISPR` shows it pending again as soon
   as you step past the return.
4. **Fix:** read SR, then DR whenever any receive error flag is set, as in the example above; count the
   errors; and feed the watchdog from the main loop, where a starved main loop actually shows up.
5. **The opposite symptom, "the ISR never fires",** is one of the three enable layers. Check them in
   order: the peripheral's interrupt-enable bit, `NVIC->ISER`, then PRIMASK. Then check that the
   handler's name matches the vector table exactly. A misspelt `USART2_IRQHandler` silently binds to
   `Default_Handler`, the infinite loop in the startup file.

A related one-off re-entry: if the very last instruction of an ISR clears a level-triggered flag, the
write can still be in the bus's write buffer at exception return. The NVIC samples the still-asserted
line and runs the ISR once more with nothing to do. Clear the flag early, or read the register back
(or add `__DSB()`) before returning.

## Interview answer

> **"Walk me through how an interrupt gets from a peripheral to your C handler on a Cortex-M."**
>
> The peripheral asserts its line when an enabled event occurs. The NVIC marks it pending and, if
> it is enabled, more urgent than the current execution priority, and not masked by PRIMASK or
> BASEPRI, the core takes it: it stacks R0–R3, R12, LR, PC and xPSR, loads the handler address from the
> vector table and sets LR to an EXC_RETURN value, which is why the handler can be a plain C function.
> In the handler I read the status once, clear every cause I handle in the peripheral, move data into
> a buffer and return. Two things I always check: priorities set with the CMSIS call so the
> implemented-bits shift is right, and a level source cleared before return so it does not storm.

## References

- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), the exception model and the NVIC.
- Arm, *Cortex-M4 Devices Generic User Guide* (DUI 0553), "Nested Vectored Interrupt Controller".
- Arm, *CMSIS-Core* documentation, "Interrupts and Exceptions (NVIC)".
