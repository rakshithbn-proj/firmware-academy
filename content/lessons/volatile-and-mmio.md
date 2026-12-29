## Why the compiler can betray you

An optimizing C compiler assumes that **only your code changes memory**. If you read a variable twice
without writing it in between, the compiler may read it once and reuse the value. For ordinary RAM
that is a great optimization. For a hardware register it is a bug.

```c
#define UART0_SR  (*(uint32_t *)0x4000C018u)   // status register — WRONG: not volatile
#define TXFE      (1u << 7)

void wait_tx_empty(void) {
    while ((UART0_SR & TXFE) == 0) { }  // may compile to an infinite loop
}
```

The compiler sees a loop that never writes `UART0_SR`, hoists the load out of the loop, and you get
either an infinite loop or a loop that never runs.

### What the compiler actually emitted

This is clang 18 at `-O2` for a Cortex-M4 (`--target=thumbv7em-none-eabi -mcpu=cortex-m4`), with the
directives removed:

```text
wait_bad:                       @ no volatile
    movw  r0, #49176            @ r0 = 0x4000C018
    movt  r0, #16384
    ldrb  r0, [r0]              @ ONE load, and only a byte of it
    lsls  r0, r0, #24           @ test bit 7
    it    mi
    bxmi  lr                    @ bit set: return
    b     .LBB0_1               @ bit clear: branch to itself forever

wait_ok:                        @ volatile (loop shown rolled up; clang unrolls it)
    ...
.LBB1_1:
    ldr   r1, [r0]              @ a full 32-bit load on every iteration
    lsls  r1, r1, #24
    bpl   .LBB1_1
    bx    lr
```

Two things went wrong without `volatile`, not one. The load was hoisted, so the loop spins on a value
read once. The access was also **narrowed** to a byte (`ldrb`), because only bit 7 was used. Many
peripherals require 32-bit accesses: a byte read can return the wrong lane, be ignored, or raise a bus
fault. `volatile` keeps both the number of accesses and their width as written.

## `volatile` means "every access is observable"

`volatile` tells the compiler that each read and write is a side effect that must happen, in program
order relative to other volatile accesses, exactly as many times as written.

```c
#define UART0_SR  (*(volatile uint32_t *)0x4000C018u)
```

Use `volatile` for:

- **Memory-mapped peripheral registers** (status, data, control).
- **Variables shared between an ISR and main code** (e.g. a `rx_ready` flag).
- Memory modified by **DMA** or another bus master.

## Memory-mapped I/O with structs

Vendor headers (CMSIS) model a peripheral as a struct overlaid on its base address:

```c
typedef struct {
    volatile uint32_t DR;    // 0x00 data
    volatile uint32_t RSR;   // 0x04 receive status
    uint32_t          _reserved[4];
    volatile uint32_t FR;    // 0x18 flags
} UART_TypeDef;

#define UART0 ((UART_TypeDef *)0x4000C000u)

while (UART0->FR & (1u << 5)) { }  // wait while TX FIFO full
UART0->DR = 'A';
```

The struct layout must match the datasheet's register offsets exactly — padding members keep the
offsets honest. Many headers also mark read-only registers `volatile const`.

## What `volatile` does **not** do

- It is **not atomic**. `counter++` on a volatile is still read-modify-write and can be torn by an
  interrupt. Use critical sections or atomic instructions (LDREX/STREX, C11 `<stdatomic.h>`).
- It does **not order non-volatile accesses**, and it does not emit memory barriers. On Cortex-M with
  caches or write buffers, use `__DSB()` / `__DMB()` where ordering with hardware matters.
- It is not a substitute for proper synchronization in an RTOS.

## Where the qualifier goes

`volatile` binds to whatever is on its left, or to the type on its right if nothing is on its left. Read
declarations from right to left:

```c
volatile uint32_t *p2;          // pointer to volatile uint32_t: the register is volatile. Usually what you want.
uint32_t *volatile p1;          // volatile pointer to plain uint32_t: the pointer variable is volatile, the register is not.
volatile uint32_t *volatile p3; // both: a pointer an ISR may change, to a register.
```

A driver that stores `uint32_t *volatile base` can work even at `-O2`, but only by luck. The compiler must
fetch the pointer again each time round a loop, so it happens to read the register again too. The register
accesses are still plain: copy `base` to an ordinary `uint32_t *` first, and the loop hangs exactly as
`wait_bad` did. The cast inside a macro is
the same rule: `(*(volatile uint32_t *)ADDR)` makes the object volatile; `(volatile)` applied after a
dereference does nothing useful.

## Reads that have side effects

`volatile` also makes the compiler perform every read you write. That matters for registers where a
read changes the hardware: clear-on-read status registers, FIFO data registers that pop a byte on each
read, and counters latched on read. Reading such a register twice in one expression is a bug that
`volatile` will faithfully preserve:

```c
#define ISR_REG (*(volatile uint32_t *)0x40011000u)   // clear-on-read status

int twice(void) {                 // BUG: two reads; the second sees bits already cleared
    if (ISR_REG & 1u) { if (ISR_REG & 2u) return 3; return 1; }
    return 0;
}

int once(void) {                  // read once into a local, then test the copy
    uint32_t s = ISR_REG;
    return (s & 1u) ? ((s & 2u) ? 3 : 1) : 0;
}
```

The generated code for `twice` contains two `ldr` instructions from `0x40011000`, and `once` contains one.
Two related traps:

- **Copying a whole peripheral struct** (`UART_TypeDef snapshot = *UART0;`) reads every register in it,
  including data and clear-on-read registers, and can pop a FIFO or lose a status bit. Read the
  registers you need, one by one.
- **C bit-fields on registers** let the compiler pick the access width and merge or split accesses: see
  [Bit Manipulation for Registers](/lessons/bit-manipulation#avoid-c-bit-fields-for-registers).

## ISR flags: volatile is necessary, not sufficient

```c
static volatile uint8_t rx_ready;
static uint8_t rx_byte;                       // plain: written by the ISR, read by main

void USART1_IRQHandler(void) { rx_byte = (uint8_t)UART0->DR; rx_ready = 1; }
```

`volatile` on the flag guarantees that `main` re-reads it each time. It does **not** stop the compiler
from moving the plain store to `rx_byte` after the volatile store to `rx_ready`, because the standard
orders volatile accesses only against other volatile accesses. On a single core, either make the shared
data volatile too or publish it with C11 atomics (release store, acquire load). With a second core or a
DMA engine, the hardware can reorder as well, and you need atomics or barriers. The full message-passing
pattern is in [The C/C++ Memory Model and Atomics](/lessons/memory-model-and-atomics#ordering-the-message-passing-pattern).

## Debug this

> A UART driver works in the debug build. In the release build, `uart_flush()` hangs forever on some
> boards and returns before the last byte is sent on others.

1. **Compare the builds, not the boards.** `-O0` performs every access as written; `-O2` does not. A
   hang that appears only with optimisation points first at a missing qualifier.
2. **Read the disassembly of the wait loop** (`arm-none-eabi-objdump -d --disassemble=uart_flush`). A
   loop with no load inside it, or with an `ldrb` where the register needs `ldr`, is the bug.
3. **Check the declaration, not just the macro.** The usual cause is a register pointer stored in a plain
   `uint32_t *` field of a driver struct. `uint32_t *volatile` is wrong too: it hangs once it is copied to a plain pointer.
4. **"Returns too early" is the other symptom.** If the compiler proved the flag was set on the first read
   (because it hoisted that read above the write that starts the transfer), the loop runs zero times.
5. **Fix and verify:** qualify the pointed-to type, rebuild, and confirm a full-width load inside the
   loop. Add a test that builds the driver at `-O2` in CI, so the debug build is not the only one tested.

## Interview answer

> **"What does `volatile` do, and when do you use it?"**
>
> It tells the compiler that every access to the object is observable, so it must perform each read and
> write, with the width written and in order relative to other volatile accesses. I use it for
> memory-mapped registers, and for data shared with an ISR on a single core. It does not make anything
> atomic, it does not order plain accesses around it, and it emits no barriers, so for ISR or multi-core
> communication I use C11 atomics or a critical section, and `__DMB()`/`__DSB()` where the hardware must
> see an order. Two traps I check for: the qualifier on the pointer instead of the pointee, and reading a
> clear-on-read register twice.

**Going deeper:** atomicity and ordering between threads, interrupts and cores, with measurements, are in [The C/C++ Memory Model and Atomics](/lessons/memory-model-and-atomics).

## Key takeaways

1. Every hardware register access goes through a `volatile`-qualified lvalue.
2. Flags shared with ISRs are `volatile` *and* accessed atomically or inside a critical section.
3. `volatile` controls the compiler, not the CPU pipeline or the bus — barriers do that.

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17), §5.1.2.3 (program execution and observable behaviour) and §6.7.3 (type qualifiers, `volatile`).
- GCC manual, section "When is a Volatile Object Accessed?".
- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), chapter on the memory model (Device and Strongly-ordered memory, barriers).
