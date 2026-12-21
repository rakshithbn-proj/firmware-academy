## Four wires and a shift register

SPI (Serial Peripheral Interface) is the simplest fast serial bus on a board. It connects a
controller (traditionally "master") to one or more peripherals ("slaves") with:

| Signal | Also called | Direction | Purpose |
|---|---|---|---|
| SCK | SCLK, CLK | Controller → peripheral | Clock, driven only by the controller |
| MOSI | COPI, SDO (on the controller) | Controller → peripheral | Data out |
| MISO | CIPO, SDI (on the controller) | Peripheral → controller | Data in |
| CS | SS, NSS, CE | Controller → one peripheral | Chip select, usually active low |

Inside, each side is a shift register. On every clock pulse the controller shifts one bit out on
MOSI while the peripheral shifts one bit out on MISO. After eight clocks the two have **exchanged** a
byte. SPI is therefore always full duplex. To read, you must send something (a dummy byte); every
byte you send also brings one back, which you may ignore.

There is no addressing, no acknowledgement and no standard for what the bytes mean. Each device's
datasheet defines its own command format. In exchange SPI is fast (tens of MHz is common) and very
simple to implement.

## Clock polarity and phase: the four modes

Controller and peripheral must agree on two settings:

- **CPOL** (clock polarity): the level of SCK while idle. 0 = idle low, 1 = idle high.
- **CPHA** (clock phase): which edge samples the data. 0 = sample on the first (leading) edge of each
  clock pulse, so the first bit must already be on the line when CS goes low; 1 = sample on the
  second (trailing) edge.

| Mode | CPOL | CPHA | Idle clock | Data sampled on | Data changes on |
|---|---|---|---|---|---|
| 0 | 0 | 0 | Low | Rising edge | Falling edge |
| 1 | 0 | 1 | Low | Falling edge | Rising edge |
| 2 | 1 | 0 | High | Falling edge | Rising edge |
| 3 | 1 | 1 | High | Rising edge | Falling edge |

Mode 0 is the most common, and many devices accept both 0 and 3. The datasheet's timing diagram is
the authority: find the clock's idle level and the edge on which the data is stable.

A mode mismatch rarely gives obvious garbage. Typically every byte comes back shifted by one bit,
so values look doubled or halved, or the device works at low clock rates and fails at higher ones.

## Chip select is part of the protocol

Most devices treat the CS falling edge as "a new command starts" and the rising edge as "the command
is over": that is when a write takes effect or the internal address counter resets. Therefore:

- Hold CS low for the **whole transaction**, including the command byte and every data byte.
- Raise it only after the last bit has actually left the shift register. On STM32, the "transmit
  buffer empty" flag (`TXE`) means the *buffer* can take another byte, while the last one may still be
  shifting. Wait for the busy flag (`BSY`) to clear first.
- Many designs drive CS from an ordinary GPIO. The SPI block's hardware NSS output often toggles per
  frame or behaves differently between chip families, and a GPIO gives you full control.
- With several devices, each gets its own CS line, and only one is low at a time. Devices on a shared
  bus may need different modes or speeds, so reconfigure the SPI block between transactions.

## Reading a sensor register

Many sensors use a common convention: the first byte is the register address, with bit 7 set for a
read, followed by as many dummy bytes as you want to read. The Bosch BME280, for example, has its
chip-ID register at `0xD0`, which reads `0x60`. Reading it is the standard "is the wiring right?"
check on a new board.

```c
static inline void cs_low(void)  { GPIOA->BSRR = GPIO_BSRR_BR4; }
static inline void cs_high(void) { GPIOA->BSRR = GPIO_BSRR_BS4; }

void spi1_init(void)
{
    RCC->APB2ENR |= RCC_APB2ENR_SPI1EN;
    (void)RCC->APB2ENR;
    /* Pins: PA5 SCK, PA6 MISO, PA7 MOSI in AF5; PA4 as a GPIO output for CS (idle high). */

    SPI1->CR1 = SPI_CR1_MSTR                 /* controller (master) */
              | SPI_CR1_SSM | SPI_CR1_SSI    /* software CS: keep the internal NSS high */
              | (3u << SPI_CR1_BR_Pos);      /* 84 MHz / 16 = 5.25 MHz; CPOL = CPHA = 0: mode 0 */
    SPI1->CR1 |= SPI_CR1_SPE;                /* enable */
}

/* Send one byte and return the byte that arrived at the same time. */
static uint8_t spi1_xfer(uint8_t out)
{
    while (!(SPI1->SR & SPI_SR_TXE)) { }
    *(volatile uint8_t *)&SPI1->DR = out;    /* 8-bit access */
    while (!(SPI1->SR & SPI_SR_RXNE)) { }
    return *(volatile uint8_t *)&SPI1->DR;
}

uint8_t sensor_read_reg(uint8_t reg)
{
    cs_low();
    spi1_xfer(reg | 0x80u);                  /* bit 7 = 1 means read */
    uint8_t value = spi1_xfer(0x00);         /* dummy byte clocks the answer out */
    while (SPI1->SR & SPI_SR_BSY) { }        /* last bit fully shifted out */
    cs_high();
    return value;
}

void sensor_read_burst(uint8_t first_reg, uint8_t *buf, size_t len)
{
    cs_low();
    spi1_xfer(first_reg | 0x80u);
    for (size_t i = 0; i < len; i++) {
        buf[i] = spi1_xfer(0x00);            /* the device auto-increments the address */
    }
    while (SPI1->SR & SPI_SR_BSY) { }
    cs_high();
}
```

Points worth noticing:

- `SSM | SSI` tells the SPI block that chip select is handled in software. Without `SSI`, the block
  sees its own NSS input low, assumes another controller has taken the bus, and drops out of
  controller mode with a mode fault.
- The code reads `DR` after every byte, even the command byte's useless reply. Otherwise the receive
  side overruns and later reads return stale data.
- The 8-bit cast matters on SPI blocks with a FIFO (STM32F0, F3, L4 and newer): a 16-bit write to
  `DR` there queues **two** bytes.
- Burst reads (one command, many data bytes) are much faster than one transaction per register, and
  they read multi-byte values such as a 20-bit pressure reading as a consistent snapshot. Some
  devices auto-increment the address only when a specific bit in the command is set.

For transfers longer than a handful of bytes, use DMA. The CPU then sets up the transfer and does
other work, and an interrupt tells it when CS can be raised.

## Speed and signal integrity

The maximum clock is the lowest of: the peripheral's datasheet limit, the controller's limit, and
what the wiring allows. Read data has an extra constraint. MISO must get from the peripheral back to
the controller within about half a clock period, including the peripheral's output delay. On long
wires or through level shifters that round trip, not the datasheet maximum, limits the speed.

Bring up a new board at a low clock (a few hundred kHz to 1 MHz), confirm the ID register, then raise
the clock while checking the signals with a scope or a logic analyser with an SPI decoder.

Common failure signatures:

| Symptom | Likely cause |
|---|---|
| Every read returns `0xFF` | MISO not driven: CS not reaching the device, device unpowered, or wrong pin |
| Every read returns `0x00` | MISO stuck low, or the controller's MISO pin not in alternate-function mode |
| Values shifted by one bit | CPOL/CPHA mismatch |
| Works slowly, fails fast | Wiring too long, missing ground return, ringing on SCK, MISO round trip too slow |
| Writes ignored | CS raised too early (before `BSY` cleared) or not raised between commands |

## References

- P. Dhaker, "Introduction to SPI Interface", *Analog Dialogue* 52-09 (Analog Devices, 2018).
- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapter "Serial peripheral interface (SPI)" (CPOL, CPHA and NSS handling).
