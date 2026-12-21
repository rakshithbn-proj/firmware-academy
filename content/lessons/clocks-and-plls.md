## Where the clock comes from

Every synchronous circuit in an MCU needs a clock, and most MCUs offer several sources:

| Source | What it is | Typical use |
|---|---|---|
| **HSI** (internal RC) | On-chip RC oscillator, e.g. 16 MHz on an STM32F4 | Default after reset; fine for many UARTs and timers; accuracy around 1 % at room temperature, worse across temperature |
| **HSE** (external crystal) | 4–26 MHz quartz crystal or an external clock signal | Accurate, stable reference for USB, CAN, Ethernet and precise baud rates |
| **LSI** (internal low-speed RC) | About 32 kHz, very inaccurate | Independent watchdog |
| **LSE** (32.768 kHz crystal) | Watch crystal; 32768 = 2¹⁵, so a 15-bit divider gives exactly 1 Hz | Real-time clock, low-power timekeeping |
| **PLL** | Multiplies a reference up to a high frequency | System clock above the crystal frequency |

The chip starts on the internal RC because it needs no external parts and is running within
microseconds. Your startup code then switches to something faster or more accurate.

## How a PLL multiplies

A phase-locked loop contains a voltage-controlled oscillator (VCO) that runs at a high frequency.
A divided-down copy of the VCO output is compared with the reference, and the VCO is pulled until the
two match in phase. The VCO then runs at exactly *N* times the (divided) reference. Output dividers
produce the clocks you actually use.

On an STM32F4 the main PLL has four settings, each with a legal range from the reference manual:

```text
f_VCO_in  = f_HSE / M         must be 1–2 MHz (2 MHz gives lower jitter)
f_VCO     = f_VCO_in × N      must be 100–432 MHz
f_SYSCLK  = f_VCO / P         P ∈ {2, 4, 6, 8}, SYSCLK ≤ 168 MHz on an F407
f_USB     = f_VCO / Q         must be exactly 48 MHz for USB
```

Worked example with an 8 MHz crystal:

- M = 4 gives 2 MHz at the PLL input.
- N = 168 gives a 336 MHz VCO.
- P = 2 gives a 168 MHz system clock.
- Q = 7 gives 48 MHz for USB.

Always check every intermediate value, not only the output. A configuration that produces the right
SYSCLK from an out-of-range VCO may lock on the bench and fail on another chip or at another
temperature. Vendor tools (STM32CubeMX's clock tree, NXP's Clocks tool) do this check for you, and
reading their generated code is a good way to learn the sequence.

## The switch-over sequence

Order matters. Raising the clock before flash and the core voltage are ready gives crashes that
depend on the chip, the temperature and the code layout.

```c
/* 8 MHz crystal -> 168 MHz SYSCLK, 48 MHz USB clock (STM32F407). */
void clock_init_168mhz(void)
{
    /* 1. Start the crystal oscillator and wait until it is stable. */
    RCC->CR |= RCC_CR_HSEON;
    while (!(RCC->CR & RCC_CR_HSERDY)) { }

    /* 2. Core voltage scale 1 is required for 168 MHz. */
    RCC->APB1ENR |= RCC_APB1ENR_PWREN;
    PWR->CR |= PWR_CR_VOS;

    /* 3. PLL: 8 MHz / M=4 = 2 MHz -> x N=168 = 336 MHz VCO -> / P=2 = 168 MHz, / Q=7 = 48 MHz. */
    RCC->PLLCFGR = RCC_PLLCFGR_PLLSRC_HSE
                 | (4u   << RCC_PLLCFGR_PLLM_Pos)
                 | (168u << RCC_PLLCFGR_PLLN_Pos)
                 | (0u   << RCC_PLLCFGR_PLLP_Pos)   /* 0b00 means divide by 2 */
                 | (7u   << RCC_PLLCFGR_PLLQ_Pos);
    RCC->CR |= RCC_CR_PLLON;
    while (!(RCC->CR & RCC_CR_PLLRDY)) { }

    /* 4. Flash wait states BEFORE the clock goes up. */
    FLASH->ACR = FLASH_ACR_LATENCY_5WS | FLASH_ACR_PRFTEN | FLASH_ACR_ICEN | FLASH_ACR_DCEN;

    /* 5. Bus prescalers: AHB 168 MHz, APB1 42 MHz (max 42), APB2 84 MHz (max 84). */
    RCC->CFGR = (RCC->CFGR & ~(RCC_CFGR_HPRE | RCC_CFGR_PPRE1 | RCC_CFGR_PPRE2))
              | RCC_CFGR_HPRE_DIV1 | RCC_CFGR_PPRE1_DIV4 | RCC_CFGR_PPRE2_DIV2;

    /* 6. Switch SYSCLK to the PLL and wait for the hardware to confirm. */
    RCC->CFGR = (RCC->CFGR & ~RCC_CFGR_SW) | RCC_CFGR_SW_PLL;
    while ((RCC->CFGR & RCC_CFGR_SWS) != RCC_CFGR_SWS_PLL) { }

    SystemCoreClock = 168000000u;  /* CMSIS variable used by delay and baud-rate code */
}
```

Production code puts a timeout on each `while` loop. A missing or broken crystal otherwise hangs the
board forever before it can report anything. On timeout, stay on HSI and record the failure.

## Prescalers and peripheral clocks

Peripherals do not run at SYSCLK. The clock passes through the AHB prescaler (giving HCLK), then the
APB prescalers (giving PCLK1 and PCLK2). Each peripheral's clock is the clock of the bus it hangs on,
so you need the bus to calculate baud rates, timer periods and ADC conversion times.

With the configuration above:

| Clock | Frequency | Used by |
|---|---|---|
| HCLK | 168 MHz | Core, AHB peripherals, DMA, SysTick |
| PCLK2 | 84 MHz | USART1/6, SPI1, ADC, TIM1/8 bus interface |
| PCLK1 | 42 MHz | USART2/3, I²C, SPI2/3, TIM2–7 bus interface |
| TIM2–7 kernel clock | 84 MHz | Timer counters on APB1 |

The last row is a classic trap. On STM32 parts, when an APB prescaler is not 1, the timers on that bus
are clocked at **twice** PCLK. A timer calculation that uses 42 MHz will run at double the expected
rate. The clock tree diagram in the reference manual shows these doublers. Check it for every timer.

## Clock gating

After reset almost every peripheral clock is **off**. Clocking a block costs dynamic power even when
it does nothing, so the chip starts with them disabled. You turn on each block you use:

```c
void gpioa_clock_on(void)
{
    RCC->AHB1ENR |= RCC_AHB1ENR_GPIOAEN;
    (void)RCC->AHB1ENR;   /* read back: gives the clock time to reach the peripheral */
}
```

On STM32, while a peripheral's clock is off, writes to its registers are ignored and reads return
zero, with no fault at all. Other families fault instead, which is at least easier to spot. "I configured the GPIO but the pin does nothing" is very often a missing enable bit.
Some parts need a short delay between enabling a clock and the first access, which the read-back
covers.

## Verifying and protecting the clock

- **Measure it.** Most MCUs can route an internal clock to a pin (the MCO pin on STM32, usually with
  a divider). A scope or frequency counter on that pin settles any argument about the real frequency.
  Toggling a GPIO from a SysTick handler is a quick second check.
- **Clock security system.** Many MCUs can detect a failed crystal. On STM32 the CSS switches the
  system to HSI and raises an NMI. Your NMI handler should record the event and bring the system into
  a safe state, because all your baud rates and timer periods are now wrong.
- **Update the bookkeeping.** Libraries compute baud rates from `SystemCoreClock` or a similar
  variable. Change the clock without updating it and every derived value is wrong.

## References

- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapter "Reset and clock control (RCC)".
- STMicroelectronics, *AN2867: Oscillator design guide for STM8AF/AL/S, STM32 MCUs and MPUs*.
