// Hand-written lesson bodies (markdown). Other lessons are generated on demand by the AI.

export const VOLATILE_AND_MMIO = `## Why the compiler can betray you

An optimizing C compiler assumes that **only your code changes memory**. If you read a variable twice
without writing it in between, the compiler may read it once and reuse the value. For ordinary RAM
that is a great optimization. For a hardware register it is a bug.

\`\`\`c
#define UART0_SR  (*(uint32_t *)0x4000C018u)   // status register — WRONG: not volatile
#define TXFE      (1u << 7)

void wait_tx_empty(void) {
    while ((UART0_SR & TXFE) == 0) { }  // may compile to an infinite loop
}
\`\`\`

The compiler sees a loop that never writes \`UART0_SR\`, hoists the load out of the loop, and you get
either an infinite loop or a loop that never runs.

## \`volatile\` means "every access is observable"

\`volatile\` tells the compiler that each read and write is a side effect that must happen, in program
order relative to other volatile accesses, exactly as many times as written.

\`\`\`c
#define UART0_SR  (*(volatile uint32_t *)0x4000C018u)
\`\`\`

Use \`volatile\` for:

- **Memory-mapped peripheral registers** (status, data, control).
- **Variables shared between an ISR and main code** (e.g. a \`rx_ready\` flag).
- Memory modified by **DMA** or another bus master.

## Memory-mapped I/O with structs

Vendor headers (CMSIS) model a peripheral as a struct overlaid on its base address:

\`\`\`c
typedef struct {
    volatile uint32_t DR;    // 0x00 data
    volatile uint32_t RSR;   // 0x04 receive status
    uint32_t          _reserved[4];
    volatile uint32_t FR;    // 0x18 flags
} UART_TypeDef;

#define UART0 ((UART_TypeDef *)0x4000C000u)

while (UART0->FR & (1u << 5)) { }  // wait while TX FIFO full
UART0->DR = 'A';
\`\`\`

The struct layout must match the datasheet's register offsets exactly — padding members keep the
offsets honest. Many headers also mark read-only registers \`volatile const\`.

## What \`volatile\` does **not** do

- It is **not atomic**. \`counter++\` on a volatile is still read-modify-write and can be torn by an
  interrupt. Use critical sections or atomic instructions (LDREX/STREX, C11 \`<stdatomic.h>\`).
- It does **not order non-volatile accesses**, and it does not emit memory barriers. On Cortex-M with
  caches or write buffers, use \`__DSB()\` / \`__DMB()\` where ordering with hardware matters.
- It is not a substitute for proper synchronization in an RTOS.

## Key takeaways

1. Every hardware register access goes through a \`volatile\`-qualified lvalue.
2. Flags shared with ISRs are \`volatile\` *and* accessed atomically or inside a critical section.
3. \`volatile\` controls the compiler, not the CPU pipeline or the bus — barriers do that.
`;

export const BIT_MANIPULATION = `## Registers are bit fields

Peripheral control registers pack many independent settings into one word. Firmware constantly needs
to set, clear, toggle and test individual bits without disturbing the others.

| Operation | Idiom | Example |
|---|---|---|
| Set bit n | \`reg \\|= (1u << n);\` | enable a clock gate |
| Clear bit n | \`reg &= ~(1u << n);\` | disable an interrupt |
| Toggle bit n | \`reg ^= (1u << n);\` | blink an LED |
| Test bit n | \`if (reg & (1u << n))\` | check a status flag |

Always shift an **unsigned** constant (\`1u\`). \`1 << 31\` shifts into the sign bit of a signed
\`int\`, which is undefined behaviour.

## Multi-bit fields

To write a 3-bit field at position 4 (bits 6:4):

\`\`\`c
#define MODE_Pos   4u
#define MODE_Msk   (0x7u << MODE_Pos)

uint32_t v = REG;
v &= ~MODE_Msk;                         // clear the field
v |= (mode << MODE_Pos) & MODE_Msk;     // insert the new value, masked
REG = v;                                // single write back
\`\`\`

Reading it back: \`mode = (REG & MODE_Msk) >> MODE_Pos;\`

## Read-modify-write hazards

\`REG |= bit\` is three steps: load, OR, store. If an interrupt modifies the same register between the
load and the store, its change is lost. Mitigations:

- **Dedicated set/clear registers** — e.g. STM32 \`GPIOx->BSRR\` sets or resets pins with a single
  write, no read needed.
- **Bit-banding** (Cortex-M3/M4): each bit of a region is aliased to its own word address; writing
  that word changes exactly one bit atomically.
- Disable interrupts around the RMW sequence (a short critical section).

## Write-1-to-clear flags

Many status registers clear a flag when you **write a 1** to it. Doing \`SR |= FLAG\` would read all
currently-set flags and write them back as 1s — clearing *every* pending flag, not just yours. Write the
mask directly instead: \`SR = FLAG;\`.

## Useful tricks

- Is \`x\` a power of two? \`x && !(x & (x - 1))\`
- Lowest set bit: \`x & -x\` (on unsigned)
- Count set bits: \`__builtin_popcount(x)\`; leading zeros: \`__builtin_clz(x)\` (maps to Cortex-M \`CLZ\`).

## Avoid C bit-fields for registers

\`struct { unsigned en:1; unsigned mode:3; }\` looks neat, but bit order, padding and access width are
implementation-defined. A compiler may perform a byte access to a register that requires 32-bit access.
Use masks and shifts for hardware; reserve bit-fields for internal data where layout doesn't matter.
`;

export const NVIC_AND_ISRS = `## Interrupts on Cortex-M

An interrupt lets a peripheral demand the CPU's attention. On ARM Cortex-M the **NVIC** (Nested
Vectored Interrupt Controller) manages up to hundreds of external interrupt lines plus the core
exceptions (Reset, NMI, HardFault, SysTick, PendSV, SVCall).

## The vector table

At reset the core reads the **vector table** (by default at address 0x00000000, relocatable via
\`SCB->VTOR\`):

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

\`\`\`c
volatile uint32_t ticks;

void SysTick_Handler(void) {
    ticks++;
}
\`\`\`

## Enabling an interrupt — three layers

1. **Peripheral**: enable the specific event (e.g. UART "RX not empty" interrupt enable bit).
2. **NVIC**: \`NVIC_EnableIRQ(USART2_IRQn);\` and set a priority with \`NVIC_SetPriority\`.
3. **Core**: interrupts globally enabled (PRIMASK clear — \`__enable_irq()\`).

Missing any layer means the handler never runs — the most common "my ISR doesn't fire" bug.

## Priorities and nesting

Lower numeric priority = **more urgent**. A higher-priority interrupt can preempt a running lower-priority
ISR (nesting). Priority bits are split into *group (preempt)* and *sub-priority* fields via
\`NVIC_SetPriorityGrouping\`; sub-priority only breaks ties between pending interrupts, it never preempts.

Cortex-M optimizations reduce latency: **tail-chaining** (back-to-back ISRs skip the unstack/restack)
and **late arrival** (a higher-priority IRQ arriving during stacking is served first).

## Writing good ISRs

- **Keep them short**: acknowledge the source, move data to a buffer, set a flag, return. Defer heavy
  work to the main loop or an RTOS task.
- **Clear the interrupt flag** in the peripheral, or the ISR re-enters forever. On some parts the clear
  must complete before return — read the register back or use \`__DSB()\`.
- Shared variables are \`volatile\`; multi-byte shared data needs a critical section or lock-free ring
  buffer (single producer / single consumer).
- Never block (no \`printf\` over a slow UART, no waiting on mutexes). In FreeRTOS use the \`...FromISR\`
  APIs and respect \`configMAX_SYSCALL_INTERRUPT_PRIORITY\`.

## Critical sections

\`\`\`c
uint32_t primask = __get_PRIMASK();
__disable_irq();
/* touch shared state */
__set_PRIMASK(primask);   // restores previous state — safe to nest
\`\`\`

On Cortex-M3 and above, \`BASEPRI\` can mask only interrupts below a priority threshold, leaving
urgent ones live.
`;

export const UART_BASICS = `## What a UART does

A **UART** (Universal Asynchronous Receiver/Transmitter) sends bytes over a single wire per direction
(TX, RX) with **no shared clock**. Both sides agree on a baud rate in advance and resynchronize on every
frame.

## The frame

Idle line is high (logic 1). Each character is:

\`\`\`
 idle ─┐ start ┌─ D0 ─ D1 ─ … ─ D7 ─[parity]─┌ stop ─ idle
       └───────┘                             (high)
\`\`\`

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

\`\`\`
divider = f_peripheral_clock / (oversampling × baud)
\`\`\`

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

\`\`\`c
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
\`\`\`

## Error flags

- **Framing error** — stop bit read as 0: baud mismatch or noise.
- **Overrun** — a new byte arrived before the previous one was read: service RX faster.
- **Parity error** — corrupted bit (when parity is enabled).
- **Noise flag** — samples within a bit disagreed.

Check and clear these flags; an un-cleared overrun can stop reception on some MCUs.
`;
