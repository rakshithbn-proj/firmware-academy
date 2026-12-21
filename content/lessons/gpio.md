## A pin is a small configurable circuit

A GPIO pin is more than a bit in a register. Each one contains an output driver, an input buffer,
optional pull resistors and a multiplexer that hands the pin to a peripheral. Configuring a pin
means setting each of those parts. On an STM32 every port (GPIOA, GPIOB, …) has the same register
set:

| Register | Bits per pin | Meaning |
|---|---|---|
| `MODER` | 2 | 00 input, 01 output, 10 alternate function, 11 analog |
| `OTYPER` | 1 | 0 push-pull, 1 open-drain |
| `OSPEEDR` | 2 | Output slew rate (low to very high) |
| `PUPDR` | 2 | 00 none, 01 pull-up, 10 pull-down |
| `IDR` | 1 | Input level, read-only |
| `ODR` | 1 | Output latch |
| `BSRR` | 2 | Write-only atomic set (low half) and reset (high half) |
| `AFR[0]`, `AFR[1]` | 4 | Which alternate function (0–15) drives the pin |

Other vendors use different names, but the same ideas appear everywhere.

## Push-pull or open-drain

A **push-pull** output has two transistors. It actively drives the pin high (to VDD) and actively
drives it low (to ground). Edges are fast and the level is well defined. Use it for LEDs (through a
resistor), chip selects, SPI and UART TX.

An **open-drain** output has only the low-side transistor. It can pull the line low or let go of it;
something else, a pull-up resistor, makes it high. Use it when:

- **Several devices share one wire.** Any device can pull it low and none can fight another by
  driving high. I²C and many interrupt or reset lines are built this way ("wired-AND").
- **The line's high level differs from your supply.** An open-drain pin on a 5 V-tolerant input can
  work with a pull-up to 5 V for a 5 V device. Check the datasheet's "FT" (five-volt tolerant) marking
  first: a pin without it can be damaged.

The rise time of an open-drain line is set by the pull-up resistor and the line's capacitance. The
internal pull-ups (around 40 kΩ on many MCUs) are too weak for anything fast. Fast buses need
external pull-ups of a few kΩ.

## Inputs and pull resistors

A floating input, connected to nothing, picks up noise and reads random values. It can also sit
halfway between the logic levels, where the input buffer draws extra current. Every input needs a
defined level:

- An external circuit that always drives it, or
- An internal or external pull-up or pull-down.

Unused pins are best set to **analog mode**, which disconnects the digital input buffer and gives the
lowest leakage. This matters in battery-powered designs.

## Speed is slew rate

`OSPEEDR` does not change how fast you can toggle the pin from software. It sets how sharp the edges
are. Sharp edges are needed for a 40 MHz SPI clock, and they cause ringing, crosstalk and radiated
emissions everywhere else. Use the lowest speed that meets the signal's timing. LEDs and buttons
should always be on the slowest setting.

## Alternate functions

Peripherals reach the outside world through pins in alternate-function mode. Which function number
connects which peripheral to which pin is listed in the **datasheet's** pin table, not the reference
manual. USART2_TX is AF7 on PA2 on an STM32F407, for example. A peripheral that is configured
perfectly but whose pin is still in input mode will appear completely dead.

Configure the pin fully, and set `MODER` last, so it never briefly drives a wrong level:

```c
void gpio_init(void)
{
    RCC->AHB1ENR |= RCC_AHB1ENR_GPIOAEN;
    (void)RCC->AHB1ENR;

    /* PA2 = USART2_TX: alternate function 7, set before switching the mode. */
    GPIOA->AFR[0] = (GPIOA->AFR[0] & ~GPIO_AFRL_AFSEL2) | (7u << GPIO_AFRL_AFSEL2_Pos);

    /* PA0 = button input with pull-down (button connects the pin to 3.3 V). */
    GPIOA->PUPDR = (GPIOA->PUPDR & ~GPIO_PUPDR_PUPD0) | GPIO_PUPDR_PUPD0_1;

    /* PA5 = LED, push-pull (OTYPER bit 0), low speed (OSPEEDR 00). */
    GPIOA->OTYPER &= ~GPIO_OTYPER_OT5;
    GPIOA->OSPEEDR &= ~GPIO_OSPEEDR_OSPEED5;

    /* Mode last: PA5 output (01), PA2 alternate function (10), PA0 input (00). */
    GPIOA->MODER = (GPIOA->MODER & ~(GPIO_MODER_MODE0 | GPIO_MODER_MODE2 | GPIO_MODER_MODE5))
                 | GPIO_MODER_MODE2_1 | GPIO_MODER_MODE5_0;
}

void led(bool on)  { GPIOA->BSRR = on ? GPIO_BSRR_BS5 : GPIO_BSRR_BR5; }
bool button(void)  { return (GPIOA->IDR & GPIO_IDR_ID0) != 0; }
```

## Why BSRR exists

`GPIOA->ODR |= 1u << 5;` is a read-modify-write: load ODR, OR in the bit, store it back. If an
interrupt changes another pin of the same port between the load and the store, the store overwrites
that change. `BSRR` avoids this. Writing a 1 to a bit sets or clears only that pin in a single store,
and zeros have no effect. Use it whenever more than one context drives pins on the same port.

## Electrical limits

GPIO pins are not power outputs. Datasheets give a per-pin limit (often in the 8–25 mA range) and a
lower limit for the whole port or package. The output voltage also sags as current rises. Drive LEDs
through a resistor sized for a few milliamps, and use a transistor or driver for relays, motors and
anything inductive, with a flyback diode across the coil.

## Debouncing a button

A mechanical contact does not close cleanly. It bounces for anywhere from a few hundred
microseconds to around 10–20 ms, producing a burst of edges. Counting edges directly counts one press
several times, and an edge interrupt can fire dozens of times per press.

The robust approach is to **sample at a fixed rate** and accept a new state only after it has been
seen for several samples in a row:

```c
typedef struct {
    bool    stable;   /* debounced state */
    uint8_t count;    /* consecutive samples that disagree with it */
} debounce_t;

#define DEBOUNCE_SAMPLES 4   /* 4 samples x 5 ms = 20 ms of agreement */

/* Call every 5 ms with the raw pin level. Returns true once per clean press. */
bool debounce_update(debounce_t *d, bool raw)
{
    if (raw == d->stable) {
        d->count = 0;              /* agreement: any bounce so far is forgotten */
        return false;
    }
    if (++d->count < DEBOUNCE_SAMPLES) {
        return false;              /* not convinced yet */
    }
    d->stable = raw;
    d->count = 0;
    return raw;                    /* report the press edge, not the release */
}
```

Call it from a periodic timer tick or RTOS task. If you need the button to wake the MCU from sleep,
use the edge interrupt only as a wake-up: disable it in the handler, then let the sampled debouncer
decide what happened, and re-enable it once the button is released. An RC filter feeding a
Schmitt-trigger input helps too, but software filtering is still needed for reliable results.

## References

- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapter "General-purpose I/Os (GPIO)".
- STMicroelectronics, *AN4899: STM32 GPIO configuration for hardware settings and low-power consumption*.
- J. Ganssle, *A Guide to Debouncing* (ganssle.com, 2008).
