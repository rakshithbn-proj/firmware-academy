## Two wires, many devices

I²C (Inter-Integrated Circuit) connects a controller to many peripherals with just two lines:

- **SCL**, the clock, normally driven by the controller.
- **SDA**, the data line, driven by whichever side is sending.

Both lines are **open-drain** with pull-up resistors. Every device can only pull a line low or let
go of it. That is what lets many devices share two wires without fighting, and it is also why
pull-up sizing and stuck buses are the two classic I²C problems.

| Mode | Max clock | Max rise time | Max bus capacitance |
|---|---|---|---|
| Standard-mode | 100 kHz | 1000 ns | 400 pF |
| Fast-mode | 400 kHz | 300 ns | 400 pF |
| Fast-mode Plus | 1 MHz | 120 ns | 550 pF |

The values come from the I²C specification (NXP UM10204). A bus runs at the speed of its slowest
device.

## Start, stop, address and ACK

The rule that makes the protocol work: **SDA only changes while SCL is low**. Two exceptions, made
while SCL is high, mark the frame boundaries:

- **START**: SDA falls while SCL is high.
- **STOP**: SDA rises while SCL is high.

```text
SCL  ‾‾‾‾\__/‾‾\__/‾‾\__/‾ … ‾\__/‾‾\__/‾‾\__/‾‾‾‾‾‾‾
SDA  ‾‾\__X A6 X A5 X … X R/W X ACK X ……………… __/‾‾‾‾
       START       7-bit address + R/W, then ACK        STOP
```

After START the controller sends a byte made of a **7-bit address** and a **read/write bit** (0 =
write, 1 = read). Every byte is followed by a ninth clock for the **acknowledge**:

- The receiver pulls SDA low during the ninth clock: **ACK**, "got it, continue".
- SDA stays high: **NACK**. After the address byte, that means no device has that address, or it is
  busy. When reading, the controller NACKs the **last** byte to tell the target to stop sending.

A typical register read combines a write (to set the register pointer) with a read, joined by a
**repeated START** so no other controller can take the bus in between:

```text
START | addr+W | ACK | reg | ACK | rSTART | addr+R | ACK | data0 | ACK | data1 | NACK | STOP
        (from controller)          (target ACKs)            (controller ACKs, NACKs the last byte)
```

**7-bit or 8-bit?** Datasheets disagree on how to write addresses. The BME280 is at 7-bit address
`0x76` (or `0x77`), which some documents give as `0xEC`/`0xED`: the same address shifted left with
the R/W bit included. If a device never ACKs, try the other form before suspecting the hardware.
Addresses `0x00`–`0x07` and `0x78`–`0x7F` are reserved.

## Clock stretching

A target that needs more time (to fetch data or finish a conversion) can hold SCL low after the
controller releases it. The controller must notice that SCL has not actually gone high and wait.
Hardware I²C controllers do this automatically. A bit-banged implementation must read SCL back
after releasing it, not assume it rose. Some controllers, including the I²C in many older Raspberry
Pi SoCs, handle stretching poorly, which is worth knowing before choosing a sensor that relies on it.

## Sizing the pull-up resistors

The pull-up must be **strong enough** (small enough) to charge the bus capacitance within the
allowed rise time, and **weak enough** (large enough) that a device can pull the line below the low
threshold while sinking its rated current.

```text
R_min = (VDD − V_OL,max) / I_OL         = (3.3 V − 0.4 V) / 3 mA        ≈ 0.97 kΩ
R_max = t_r / (0.8473 × C_bus)

Fast-mode,     C_bus = 100 pF:  300 ns  / (0.8473 × 100 pF) ≈ 3.5 kΩ
Standard-mode, C_bus = 100 pF:  1000 ns / (0.8473 × 100 pF) ≈ 11.8 kΩ
Fast-mode,     C_bus = 200 pF:  300 ns  / (0.8473 × 200 pF) ≈ 1.8 kΩ
```

The 0.8473 factor is the time for an RC curve to rise from 30 % to 70 % of VDD, the thresholds the
specification uses. Bus capacitance comes from every device pin (often 5–10 pF each) plus the
traces and cables. Practical consequences:

- 4.7 kΩ is a fine default for 100 kHz on a small board, and often too weak for 400 kHz. 2.2 kΩ is a
  common choice for Fast-mode.
- The MCU's internal pull-ups (tens of kΩ) are too weak for anything but very short, slow buses.
- Pull-ups belong **once per bus**. Every breakout board with its own resistors adds another in
  parallel, and several of them together can exceed what the drivers can sink.
- On a scope, slow, rounded rising edges mean the pull-up is too weak or the capacitance too high.

## Recovering a stuck bus

Suppose the MCU resets in the middle of reading a byte. The target does not know. It is still
waiting to clock out the rest of its byte, and if the current bit is a 0 it holds SDA low forever.
The controller cannot generate a START (that needs SDA high), so every transaction fails until the
target is power-cycled.

The fix, described in the specification as "bus clear", is to clock SCL by hand until the target
finishes its byte, then send a STOP. Temporarily switch both pins to open-drain GPIO:

```c
/* Lines are open-drain GPIOs: "release" lets the pull-up take the line high. */
bool i2c_bus_recover(void)
{
    sda_release();
    if (sda_read()) {
        return true;                               /* bus not stuck */
    }
    /* Clock out the rest of the target's byte and its ACK slot. We never pull SDA,
       so the target sees a NACK, stops sending and waits for a STOP or START. */
    for (int i = 0; i < 9; i++) {
        scl_low();
        delay_us(5);
        scl_release();
        delay_us(5);
    }
    if (!sda_read()) {
        return false;                              /* still stuck: needs a power cycle */
    }
    /* Generate a STOP (SDA rises while SCL is high) so every target resets its state. */
    scl_low();     delay_us(5);
    sda_low();     delay_us(5);
    scl_release(); delay_us(5);
    sda_release(); delay_us(5);
    return true;
}
```

Why always nine clocks, and not "stop as soon as SDA goes high"? The target may release SDA for a 1
bit in the middle of its byte and pull it low again for the next 0 bit. A STOP attempted at that
moment fails. Nine clocks cover the rest of any byte plus the ACK slot, which the controller leaves
high (a NACK), so the target finishes cleanly.

Run the recovery at boot before initialising the I²C peripheral, and whenever a transaction times out
with the bus busy. Then return the pins to alternate-function mode and reset the peripheral, since
the controller itself may also be confused (on STM32, toggle the `SWRST` bit in `I2C_CR1`). If a
device can still hang the bus, give it a reset pin or a power switch under firmware control.

## Writing robust I²C drivers

- **Every wait needs a timeout.** A missing device, a stuck line or a target that stretches forever
  must produce an error, not a hang.
- **Check every ACK.** A NACK on the address means "absent or busy". Some devices (EEPROMs during a
  write cycle) NACK on purpose until they are ready, which is how you poll them.
- **Use repeated START** for register reads, and read multi-byte values in one burst so they come
  from the same sample.
- **Scan the bus** at bring-up: try every legal address and list the ones that ACK. It answers
  "is the device alive and at the address I think?" in one step.
- **Use DMA or interrupts** for long transfers, especially at 100 kHz, where one byte takes about
  90 µs.

## References

- NXP, *UM10204: I²C-bus specification and user manual* (timing, clock stretching, pull-up sizing, bus clear).
- Texas Instruments, *SLVA689: I2C Bus Pullup Resistor Calculation*.
