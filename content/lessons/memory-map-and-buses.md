## One 4 GB address space

A 32-bit Cortex-M sees a single flat 4 GB address space. Flash, RAM, peripheral registers and the
core's own control registers all have addresses in it, and they are all reached with ordinary loads
and stores. Armv7-M and Armv8-M divide that space into fixed regions, each with default memory
attributes:

| Address range | Region | Typically holds | Default attributes |
|---|---|---|---|
| `0x0000_0000`–`0x1FFF_FFFF` | Code | Flash, boot ROM, sometimes tightly-coupled RAM | Normal, executable |
| `0x2000_0000`–`0x3FFF_FFFF` | SRAM | On-chip RAM | Normal, executable |
| `0x4000_0000`–`0x5FFF_FFFF` | Peripheral | Vendor peripherals (GPIO, UART, timers…) | Device, execute-never |
| `0x6000_0000`–`0x9FFF_FFFF` | External RAM | External memory controller (SDRAM, PSRAM) | Normal, executable |
| `0xA000_0000`–`0xDFFF_FFFF` | External device | Memory-mapped external devices | Device, execute-never |
| `0xE000_0000`–`0xE00F_FFFF` | Private Peripheral Bus | NVIC, SysTick, SCB, MPU, debug units | Strongly-ordered, execute-never |
| `0xE010_0000`–`0xFFFF_FFFF` | Vendor system | Vendor-specific | Device, execute-never |

The vendor decides what actually exists inside each region. On an STM32F407, for example:

| Address | What is there |
|---|---|
| `0x0800_0000` | Main flash, up to 1 MB (aliased at `0x0000_0000` when booting from flash) |
| `0x1000_0000` | 64 KB CCM RAM (core-coupled; the CPU can use it, DMA cannot) |
| `0x2000_0000` | 112 KB SRAM1, followed by 16 KB SRAM2 |
| `0x4000_0000` | APB1 peripherals (TIM2–7, USART2/3, I2C, SPI2/3…) |
| `0x4001_0000` | APB2 peripherals (TIM1/8, USART1/6, SPI1, ADC…) |
| `0x4002_0000` | AHB1 peripherals (GPIO ports, RCC, DMA1/2…) |
| `0xE000_E000` | System Control Space: NVIC, SysTick, SCB |

Unmapped addresses are not harmless. Reading one usually raises a BusFault, or a HardFault if
BusFault is not enabled. "PRECISERR at `0x40007C00`" in a fault log often means the address belongs
to a peripheral this part does not have. On some families (NXP Kinetis, for example) touching a
peripheral whose clock is gated off also faults; on STM32 the access is silently ignored instead.

## Why there is a bus matrix

The core is not the only bus master. DMA controllers, Ethernet and USB also read and write memory.
A **bus matrix** (an AHB interconnect) connects every master to every slave, so different masters can
work in parallel as long as they target different slaves. The CPU can fetch code from flash while
DMA moves ADC samples into SRAM2. When two masters want the *same* slave, an arbiter makes one wait.

That is why vendors split RAM into banks. Put DMA buffers in SRAM2 and the CPU's stack and data in
SRAM1, and they never contend.

Cortex-M3/M4 cores have separate bus interfaces: **I-Code** and **D-Code** for instruction fetches and
literal loads from the Code region, the **System** bus for everything else, and the **PPB** for core
registers. Code copied to SRAM still runs, but its fetches then share the System bus with data
accesses, so it can be slower than running from flash through the accelerator. The Cortex-M7 instead
has a 64-bit AXI master plus TCM ports, and relies on its caches.

## AHB and APB

High-speed peripherals (GPIO, DMA, USB, RCC) sit on **AHB**, clocked at or near the core clock.
Slower, simpler peripherals (UART, I²C, SPI, most timers) sit behind a bridge on **APB** buses that
often run at a fraction of the core clock. On the STM32F407 at 168 MHz, APB2 runs at most at 84 MHz
and APB1 at 42 MHz.

Two consequences matter in practice:

- **Register access costs vary.** An APB register read stalls the core for several cycles while the
  bridge synchronises clock domains. A tight loop polling a UART status register is slower than the
  same loop over a GPIO register on AHB.
- **Writes can be buffered.** The core can retire a store before it reaches an APB peripheral. If an
  ISR clears its interrupt flag as its last instruction and returns at once, the interrupt may still
  look pending and the ISR runs a second time. Read the register back, or use `__DSB()`, before
  returning.

## Flash wait states and accelerators

Flash is slow compared with the core. Its access time is a few tens of nanoseconds, while a core
cycle at 168 MHz lasts about 6 ns. The flash interface must insert **wait states**: extra cycles per
access. The reference manual gives a table by clock frequency and supply voltage. The STM32F407 at
168 MHz and 3.3 V needs 5 wait states, so an uncached fetch takes 6 cycles.

Vendors hide most of this with an accelerator. ST's ART Accelerator combines a prefetch buffer with a
small instruction cache and a data cache in front of flash, so straight-line code and short loops run
close to zero wait states. Its switches live in `FLASH->ACR`:

```c
FLASH->ACR = FLASH_ACR_LATENCY_5WS   /* must be set BEFORE raising the clock */
           | FLASH_ACR_PRFTEN        /* prefetch */
           | FLASH_ACR_ICEN          /* instruction cache */
           | FLASH_ACR_DCEN;         /* data (literal) cache */
```

Practical rules:

- Raise the wait states **before** increasing the clock and lower them **after** reducing it.
  Otherwise the core fetches flash faster than flash can answer, and crashes in strange ways.
- Branchy code and large lookup tables in flash defeat the accelerator. Code with hard timing, such
  as a fast ISR, can be placed in RAM (or ITCM on an M7) so its timing is predictable.
- Measure. The difference between accelerator on and off is easy to see by toggling a GPIO around a
  loop and timing it with a logic analyser.

## References

- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), "System address map".
- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, sections on the memory map, bus matrix and flash access latency.
- Arm, *AMBA 5 AHB Protocol Specification* (IHI 0033) and *AMBA APB Protocol Specification* (IHI 0024).
