## A timer is a counter with comparators

Hardware timers are the most versatile peripheral on an MCU. Underneath they are simple: a counter
that counts clock ticks, plus a few channels that compare the count with a value or capture it when
an input changes. Out of that come periodic interrupts, PWM outputs, pulse measurement, encoder
interfaces and one-shot delays, all without CPU time.

```text
timer clock ──► [ prescaler PSC ] ──► tick ──► [ counter CNT: 0 → ARR, then wraps ] ──► update event
                                                       │
                                     ┌─────────────────┼─────────────────┐
                                  channel 1         channel 2   …     channel 4
                              compare / capture  compare / capture
```

- The **prescaler** divides the timer clock by `PSC + 1`.
- The **counter** counts up from 0 to the **auto-reload** value `ARR`, then wraps to 0 and generates
  an **update event** (which can raise an interrupt or trigger DMA or an ADC conversion).
- Each **channel** has a capture/compare register `CCRx`. In output-compare mode it changes a pin
  when `CNT` matches; in input-capture mode it latches `CNT` when its pin sees an edge.

## Calculating PSC and ARR

The update frequency is:

```text
f_update = f_timer / ((PSC + 1) × (ARR + 1))
```

Take `f_timer` from the clock tree, not from the bus clock. On STM32, a timer on an APB bus with a
prescaler other than 1 runs at twice that bus's clock. With a 168 MHz system clock and APB1 at
42 MHz, TIM2–TIM7 count at 84 MHz.

For a 16-bit timer, both `PSC + 1` and `ARR + 1` must fit in 1–65536. Many combinations give the same
frequency. Choose the **smallest prescaler** that lets ARR fit, because a larger ARR means finer
duty-cycle steps:

```c
typedef struct { uint32_t psc, arr; } timer_cfg_t;

/* Pick PSC and ARR for a 16-bit timer: the smallest prescaler keeps the most duty resolution. */
static int timer_cfg(uint32_t f_timer, uint32_t f_target, timer_cfg_t *out)
{
    uint64_t total = ((uint64_t)f_timer + f_target / 2) / f_target;   /* ticks per period, rounded */
    uint64_t psc1  = (total + 65535) / 65536;                         /* (PSC + 1), so ARR + 1 <= 65536 */
    if (total < 2 || psc1 > 65536) return -1;                         /* out of range for this timer */
    out->psc = (uint32_t)(psc1 - 1);
    out->arr = (uint32_t)((total + psc1 / 2) / psc1 - 1);
    return 0;
}
```

| Target (84 MHz timer) | PSC | ARR | Duty steps |
|---|---|---|---|
| 20 kHz motor PWM | 0 | 4199 | 4200 (about 12 bits) |
| 1 kHz | 1 | 41999 | 42000 |
| 50 Hz servo, by the function | 25 | 64614 | 64615 (actual 50.0003 Hz) |
| 50 Hz servo, by hand | 83 | 19999 | 20000, and 1 tick = 1 µs |

The last row shows that the "best resolution" answer is not always the most convenient. With a 1 MHz
tick, a servo pulse of 1500 µs is simply `CCR = 1500`.

The trade-off is fundamental: at a fixed timer clock, **higher PWM frequency means fewer duty
steps**. 84 MHz / 20 kHz leaves 4200 steps. At 200 kHz only 420 remain.

## Generating PWM

In **PWM mode 1** with an up-counting timer, the output is active while `CNT < CCRx` and inactive
for the rest of the period. ARR sets the frequency, CCR sets the duty cycle:

```text
duty = CCRx / (ARR + 1)

CNT:  0 ····· CCR ············· ARR 0 ····· CCR ············· ARR
out:  ████████▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ ████████▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁
```

```c
/* TIM3 channel 1 on PA6 (AF2): 20 kHz PWM from an 84 MHz timer clock. */
void pwm_init(void)
{
    RCC->APB1ENR |= RCC_APB1ENR_TIM3EN;
    (void)RCC->APB1ENR;

    TIM3->PSC   = 0;                                   /* 84 MHz tick */
    TIM3->ARR   = 4199;                                /* 84 MHz / 4200 = 20 kHz */
    TIM3->CCR1  = 1050;                                /* 1050 / 4200 = 25 % duty */
    TIM3->CCMR1 = (6u << TIM_CCMR1_OC1M_Pos)           /* PWM mode 1: high while CNT < CCR1 */
                | TIM_CCMR1_OC1PE;                     /* CCR1 preload: changes apply at the update */
    TIM3->CCER  = TIM_CCER_CC1E;                       /* enable the output, active high */
    TIM3->CR1   = TIM_CR1_ARPE;                        /* ARR preload as well */
    TIM3->EGR   = TIM_EGR_UG;                          /* copy preload values into the shadows now */
    TIM3->CR1  |= TIM_CR1_CEN;                         /* start counting */
}

/* duty in tenths of a percent: 0..1000 */
void pwm_set_duty(uint32_t permille)
{
    TIM3->CCR1 = (TIM3->ARR + 1u) * permille / 1000u;
}
```

The pin also needs alternate-function mode (AF2 for TIM3 on PA6), as covered in the GPIO lesson.

**Preload registers** matter. Without preload, writing a new CCR in the middle of a period takes
effect immediately. If the new value is below the current count, the comparison is missed and you
get one full-on or full-off period: a glitch a motor or LED driver will notice. With preload enabled,
the new value waits in a buffer and is copied in at the next update event, so every period is clean.
The `UG` write forces that first copy, so the initial values are live before the counter starts.

**Advanced timers** (TIM1 and TIM8 on STM32) add what motor and power-conversion designs need:
complementary outputs for the two transistors of a half-bridge, programmable **dead time** so both
are never on at once, a break input that forces outputs safe in hardware on a fault signal, and a
main output enable bit (`MOE` in `BDTR`) that must be set before any output appears. Forgetting
`MOE` is the classic "TIM1 PWM does nothing" bug.

**Centre-aligned mode** counts up and then down. Edges of all channels are then symmetric around
the period's centre, which reduces current ripple in motor drives and gives a natural moment to
sample phase currents with the ADC.

## Measuring a pulse with input capture

In input-capture mode a channel latches `CNT` into `CCRx` at an edge, in hardware, so the measurement
has no software jitter. STM32 timers have a **PWM input** configuration that measures both the period
and the high time of a signal on one pin. Two channels watch the same input, one on each edge, and
the counter restarts at every rising edge:

```c
/* TIM2 (32-bit) measures period and high time of a signal on its channel 1 pin. */
void pulse_measure_init(void)
{
    RCC->APB1ENR |= RCC_APB1ENR_TIM2EN;
    (void)RCC->APB1ENR;

    TIM2->PSC   = 83;                                  /* 84 MHz / 84 = 1 MHz: 1 tick = 1 us */
    TIM2->ARR   = 0xFFFFFFFFu;
    TIM2->CCMR1 = TIM_CCMR1_CC1S_0                     /* IC1 <- TI1 */
                | TIM_CCMR1_CC2S_1;                    /* IC2 <- TI1 as well */
    TIM2->CCER  = TIM_CCER_CC1E                        /* IC1 on the rising edge */
                | TIM_CCER_CC2E | TIM_CCER_CC2P;       /* IC2 on the falling edge */
    TIM2->SMCR  = (5u << TIM_SMCR_TS_Pos)              /* trigger input = TI1FP1 (rising edge) */
                | (4u << TIM_SMCR_SMS_Pos);            /* reset mode: counter restarts at each rising edge */
    TIM2->CR1   = TIM_CR1_CEN;
}

uint32_t period_us(void)    { return TIM2->CCR1; }   /* rising edge to rising edge */
uint32_t high_time_us(void) { return TIM2->CCR2; }   /* rising edge to falling edge */
```

Check the reference manual for the exact off-by-one in your part's reset timing; at 1 µs resolution
it rarely matters. If the signal can stop, also handle the case where no new edge arrives: with a
16-bit timer the counter overflows and the last reading becomes stale. Enable the update interrupt,
or compare a timestamp, to report "no signal".

Without the reset trick, capture both edges into a free-running counter and subtract. Unsigned
arithmetic handles one wrap-around correctly: `(uint16_t)(now - then)` is right even if the counter
wrapped between the two captures, as long as the pulse is shorter than one full counter period.

## Other timer jobs

- **Periodic interrupt**: the update interrupt at `f_update` drives a control loop or a scheduler
  tick, with less jitter than software delays.
- **Encoder mode**: two channels decode a quadrature encoder, and `CNT` becomes the shaft position.
- **One-pulse mode**: the counter stops after one period, producing a single pulse of precise width.
- **Triggering other peripherals**: an update or compare event can start an ADC conversion or a DMA
  transfer, so sampling happens at exact intervals without the CPU.

## References

- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapters on the advanced-control and general-purpose timers.
- STMicroelectronics, *AN4776: General-purpose timer cookbook for STM32 microcontrollers*.
