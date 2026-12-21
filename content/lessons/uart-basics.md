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

### Where the ±2–3 % comes from

The receiver detects the falling edge of the start bit, then samples each bit at its centre. The last
sample that matters is the stop bit, 9.5 bit-times after the edge for 8N1. If the two clocks differ by a
fraction *e*, that sample drifts by 9.5 × *e* bit-times, and it must stay inside the stop bit: less than
half a bit from its centre.

```
9.5 × e < 0.5              →  e < 5.3 %   (perfect edge detection)
9.5 × e < 0.5 − 1/16       →  e < 4.6 %   (16× oversampling: the edge is found to within 1/16 bit)
```

That budget is shared by **both** ends and has to cover noise, slow edges and the 3-sample majority
window, so a design target of about ±2 % per side, and less with 9 data bits or parity (10.5 bit-times),
is where the rule of thumb comes from. Analog Devices' AN2141 (see References) works through it in detail.

### A worked divider: STM32F4 BRR

With 16× oversampling (`OVER8 = 0`), the STM32F4 USART divides by `USARTDIV = f_PCLK / (16 × baud)`, stored
as a 12-bit mantissa and a 4-bit fraction in sixteenths:

| PCLK | Baud | USARTDIV | BRR | Actual baud | Error |
|---|---|---|---|---|---|
| 42 MHz | 115 200 | 22.786 | 22 + 13/16 = `0x16D` | 115 068 | −0.11 % |
| 16 MHz | 115 200 | 8.681 | 8 + 11/16 = `0x8B` | 115 108 | −0.08 % |
| 16 MHz | 921 600 | 1.085 | 1 + 1/16 = `0x11` | 941 176 | **+2.12 %** |
| 84 MHz | 921 600 | 5.697 | 5 + 11/16 = `0x5B` | 923 077 | +0.16 % |

High baud rates from a slow peripheral clock leave too few clock cycles per bit for the fraction to
absorb the error: 921 600 baud from 16 MHz uses up almost the whole per-side budget before any
oscillator tolerance. Compute the actual rate for every rate you support, and move the UART to a faster
bus (USART1 and USART6 are on APB2 on the STM32F4) when the error is too large.

## Electrical levels

The MCU pins speak **TTL/CMOS levels** (0 V / 3.3 V). RS-232 uses ±3…15 V with inverted logic and
needs a transceiver (MAX3232). USB-serial adapters (CP2102, FT232, CH340) bridge to a PC. Cross the
wires: TX → RX, RX → TX, and **share ground**.

## Receiving robustly

Time is the constraint. At 115 200 baud a byte arrives every 86.8 µs; at 921 600 baud, every 10.9 µs.
An STM32F4 USART has no FIFO: one byte waits in DR while the next one shifts in, so the receive path
must read DR within about one character time, every time, whatever else is running. Polling the RX flag
drops bytes when the CPU is busy. Production firmware uses:

1. **RX interrupt + ring buffer** — the ISR pushes each byte; the main loop pops.
2. **DMA + idle-line detection** — hardware writes bytes into a circular buffer; the idle interrupt
   signals the end of a burst. Lowest CPU load at high baud rates.

The interrupt-driven version, including the overrun handling that keeps a noisy line from causing an
interrupt storm, is the worked example in
[The NVIC and Interrupt Service Routines](/lessons/nvic-and-isrs#a-worked-example-uart-receive-into-a-ring-buffer). The DMA
version is in [Direct Memory Access](/lessons/dma#variable-length-reception-uart-with-dma).

## Error flags

- **Framing error** — stop bit read as 0: baud mismatch or noise.
- **Overrun** — a new byte arrived before the previous one was read: service RX faster.
- **Parity error** — corrupted bit (when parity is enabled).
- **Noise flag** — samples within a bit disagreed.

Check and clear these flags; an un-cleared overrun can stop reception on some MCUs.

A stream of framing errors means the two ends disagree on the bit rate or the format. An occasional
framing or noise error on a long cable is noise. Count each kind separately: the counts tell you which
problem you have.

## RS-485: when the line is shared

RS-485 carries the same frames over a differential pair, so links can be hundreds of metres long and
connect many nodes, but only one node may drive the pair at a time. Firmware switches the transceiver's
driver-enable (DE) pin: assert it, send, release it. The classic bug is releasing DE on **TXE**
(transmit data register empty), which only means the last byte has moved into the shift register. The
byte is still being sent, so its last bits are cut off and the receiver sees a framing error on the final
byte of every message. Release DE on **TC** (transmission complete), or use the USART's hardware
driver-enable mode where the part has one (the STM32F4 USART does not; newer families do). Terminate
both ends of the bus with 120 Ω, and bias the idle line so that it reads as a stop level when nobody
drives it.

## Debug this

> A new board prints garbage on the console at 115 200 baud. The same firmware is fine on the
> development kit.

1. **Measure, don't guess.** Put a scope or logic analyser on TX and send `U` (0x55), which toggles on
   every bit. At 115 200 baud each bit should be 8.68 µs wide. Here it measures 27.1 µs, so the actual
   rate is about 36 900 baud, off by a factor of 0.32.
2. **A clean ratio points at a clock assumption.** 0.32 is 8/25. The firmware was built with
   `HSE_VALUE = 25000000` for the development kit; the new board has an 8 MHz crystal. The PLL
   settings were changed for the new board, but the HAL still computes PCLK, and therefore BRR, from
   the 25 MHz constant.
3. **Fix the constant, then verify from outside.** Set `HSE_VALUE` to the board's crystal, rebuild,
   and measure the bit width again. Better still, output SYSCLK on the MCO pin and measure it; see
   [Clocks, Oscillators and PLLs](/lessons/clocks-and-plls#verifying-and-protecting-the-clock).
4. **If the ratio is close to 1 instead** (about 2–5 % off), and errors come and go with
   temperature, suspect the internal RC oscillator or a high baud rate from a slow bus (the 921 600
   row in the table above).

## Interview answer

> **"How does a UART receiver stay in sync without a clock, and what can go wrong?"**
>
> Both sides agree on a bit rate. The receiver resynchronises on the falling edge of every start bit
> and samples each bit at its centre, using 16× oversampling and a majority of three samples. Because
> timing restarts every frame, clock error only has to stay small across about ten bits: the stop
> bit sample is 9.5 bit-times after the edge, which gives a total budget of a little under 5 %, or
> about ±2 % per side in practice. What goes wrong: a divider whose actual rate is off at high baud
> rates, a wrong clock constant, RC oscillator drift, overruns when an ISR is starved (the STM32F4 USART
> has no FIFO), and on RS-485, releasing the driver before the last byte has left the shift register.

## References

- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapter "Universal synchronous asynchronous receiver transmitter (USART)" (oversampling, noise and framing errors).
- Analog Devices (Maxim Integrated), *AN2141: Determining Clock Accuracy Requirements for UART Communications*.
- TIA/EIA-232-F, *Interface Between Data Terminal Equipment and Data Circuit-Terminating Equipment Employing Serial Binary Data Interchange* (signal levels).
