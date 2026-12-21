## What a UART does

A **UART** (Universal Asynchronous Receiver/Transmitter) sends bytes over a single wire per direction
(TX, RX) with **no shared clock**. Both sides agree on a baud rate in advance and resynchronize on every
frame.

## The frame

Idle line is high (logic 1). Each character is:

```
 idle ─┐ start ┌─ D0 ─ D1 ─ … ─ D7 ─[parity]─┌ stop ─ idle
       └───────┘                             (high)
```

- 1 start bit (low) — the falling edge starts the receiver's timing.
- 5–9 data bits, **LSB first** (8 is standard).
- Optional parity bit (even/odd).
- 1 or 2 stop bits (high).

"115200 8N1" = 115200 baud, 8 data bits, no parity, 1 stop bit → 10 bit-times per byte →
~11.5 kB/s of payload.

## Baud rate and clock error

The receiver samples each bit near its centre, typically using 16× oversampling. Because timing restarts
at every start bit, the error only accumulates across one frame: the combined clock mismatch between
both ends should stay below roughly **±2–3 %** for 8N1. A baud divider is usually

```
divider = f_peripheral_clock / (oversampling × baud)
```

and fractional dividers reduce the error. Internal RC oscillators can drift several percent with
temperature — use a crystal or calibrated clock for reliable links.

## Electrical levels

The MCU pins speak **TTL/CMOS levels** (0 V / 3.3 V). RS-232 uses ±3…15 V with inverted logic and
needs a transceiver (MAX3232). USB-serial adapters (CP2102, FT232, CH340) bridge to a PC. Cross the
wires: TX → RX, RX → TX, and **share ground**.

## Receiving robustly

Polling the RX flag drops bytes when the CPU is busy. Production firmware uses:

1. **RX interrupt + ring buffer** — the ISR pushes each byte; the main loop pops.
2. **DMA + idle-line detection** — hardware writes bytes into a circular buffer; the idle interrupt
   signals the end of a burst. Lowest CPU load at high baud rates.

```c
#define RB_SIZE 256u  // power of two
static volatile uint8_t  rb[RB_SIZE];
static volatile uint16_t head, tail;

void USART2_IRQHandler(void) {
    if (USART2->SR & USART_SR_RXNE) {
        uint8_t b = (uint8_t)USART2->DR;      // reading DR clears RXNE
        uint16_t next = (head + 1u) & (RB_SIZE - 1u);
        if (next != tail) { rb[head] = b; head = next; }  // drop on overflow
    }
}
```

## Error flags

- **Framing error** — stop bit read as 0: baud mismatch or noise.
- **Overrun** — a new byte arrived before the previous one was read: service RX faster.
- **Parity error** — corrupted bit (when parity is enabled).
- **Noise flag** — samples within a bit disagreed.

Check and clear these flags; an un-cleared overrun can stop reception on some MCUs.

## References

- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapter "Universal synchronous asynchronous receiver transmitter (USART)" (oversampling, noise and framing errors).
- Analog Devices (Maxim Integrated), *AN2141: Determining Clock Accuracy Requirements for UART Communications*.
- TIA/EIA-232-F, *Interface Between Data Terminal Equipment and Data Circuit-Terminating Equipment Employing Serial Binary Data Interchange* (signal levels).
