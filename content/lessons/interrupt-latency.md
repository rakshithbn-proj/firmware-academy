## What latency means

**Interrupt latency** is the time from the hardware event (an edge on a pin, a timer match, a byte
arriving) to the moment your handler starts doing useful work. **Jitter** is how much that time
varies from one event to the next. A motor controller can often compensate for a long but constant
delay. Jitter it cannot predict is what breaks control loops and protocol timing.

## Where the time goes

| Component | Typical size | What controls it |
|---|---|---|
| Peripheral to NVIC | A few cycles | Synchronising the event into the core's clock domain |
| Core hardware entry | 12 cycles on Cortex-M3/M4/M7, 15 on M0+, 16 on M0 (zero-wait-state memory) | Stacking 8 registers in parallel with the vector fetch |
| Memory wait states | 0 to tens of cycles | Where the stack, vector table and handler code live |
| Masked periods | 0 to however long you mask | Critical sections with `__disable_irq()` or `BASEPRI` |
| Other handlers first | 0 to their full run time | Higher-priority (and already-running same-priority) ISRs |
| Software prologue | A few to hundreds of cycles | Compiler register saves, HAL dispatch layers, callbacks |

The hardware part is small and fixed: 12 cycles at 168 MHz is about 71 ns. The rows below it are
usually far larger, and they are all under your control. The worst-case latency of an interrupt is
roughly:

```text
worst case = hardware entry + wait-state penalty
           + longest period with this interrupt masked
           + run time of every handler that can run before it
           + handler prologue
```

One 20 µs critical section in a driver somewhere adds 20 µs of worst-case latency to *every*
interrupt it masks, however short their handlers are.

## How the core helps

- **Multi-cycle instructions do not block.** On Armv7-M, `LDM`/`STM` sequences can be interrupted
  and resumed, and a divide can be abandoned and restarted after the handler.
- **Tail-chaining.** When one handler ends and another is pending, the core skips the unstack and
  restack and starts the next handler after about 6 cycles on M3/M4.
- **Late arrival.** If a higher-priority interrupt arrives while the core is still stacking for a
  lower one, the core serves the higher one first using the same stack frame.
- **Lazy FPU stacking.** On an M4F or M7 the hardware reserves room for the floating-point registers
  but only saves them if the handler actually uses the FPU. Handlers that avoid floating point keep
  the fast entry.

## Measuring it

Do not trust a number you have not measured on the real board.

**GPIO toggle with a logic analyser.** Drive the interrupt source from a known edge (a signal
generator into an EXTI pin, or a timer output looped back to an input) and set a spare GPIO as the
very first action in the handler:

```c
void EXTI0_IRQHandler(void)
{
    GPIOB->BSRR = GPIO_BSRR_BS0;  /* entry marker: pin high */
    EXTI->PR = EXTI_PR_PR0;       /* clear the pending flag (write 1 to clear) */
    handle_edge();
    GPIOB->BSRR = GPIO_BSRR_BR0;  /* exit marker: pin low */
}
```

Capture thousands of events and look at the **spread** between input edge and marker edge, not just
one sample. Most analysers can show a histogram of this delay. The minimum shows the hardware path;
the maximum shows what your critical sections and other ISRs cost. The marker includes the compiler's
prologue, which is part of the real latency.

**Timer input capture.** A timer channel can latch its counter value at the input edge, in hardware.
Reading the counter again on the first line of the ISR and subtracting gives the latency in timer
ticks, with no external equipment:

```c
void TIM2_IRQHandler(void)
{
    uint32_t now   = TIM2->CNT;
    uint32_t edge  = TIM2->CCR1;      /* reading CCR1 also clears the capture flag */
    record_latency(now - edge);       /* in timer ticks; keep min and max */
}
```

**Cycle counter.** On M3 and above, the DWT unit has a free-running cycle counter, handy for timing
code sections in cycles:

```c
CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;  /* enable the trace/debug blocks */
DWT->CYCCNT = 0;
DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk;
```

(Some Cortex-M7 parts also require unlocking the DWT through its lock access register first.)

## Reducing latency and jitter

1. **Shorten critical sections.** Copy a few variables under the lock and do the work outside it.
   Find the long ones by toggling a GPIO around every `__disable_irq()` region.
2. **Mask selectively.** Use `BASEPRI` (Armv7-M and later) to block only interrupts at or below a
   priority level. Leave the time-critical ones above the threshold. They then must not call RTOS
   APIs, which is the rule behind FreeRTOS's `configMAX_SYSCALL_INTERRUPT_PRIORITY`.
3. **Assign priorities by deadline.** The interrupt with the tightest deadline gets the most urgent
   priority, not the one that seems most important.
4. **Keep handlers short.** A long low-priority handler does not delay higher-priority ones, but a
   long handler at *the same* priority does. Defer work to a task or the main loop.
5. **Move hot paths to fast memory.** Place the vector table (via `SCB->VTOR`) and critical handlers
   in SRAM, or in ITCM/DTCM on an M7, to remove flash wait states and cache misses.
6. **Cut software layers.** A vendor HAL's generic handler that looks up a callback through several
   function pointers can cost more than the hardware entry. For the one interrupt that matters,
   write a direct handler.
7. **Avoid floating point in fast handlers** unless the gain is worth the extra stacking.

Write the result down: the measured worst case and the conditions it was measured under belong in
the design notes next to the timing requirement they satisfy.

## References

- Arm, *Cortex-M4 Technical Reference Manual* (DDI 0439), on exception entry timing, tail-chaining and late arrival.
- J. Yiu, *The Definitive Guide to ARM Cortex-M3 and Cortex-M4 Processors*, 3rd edition (Newnes, 2014), chapter on interrupt latency and exception handling optimisations.
