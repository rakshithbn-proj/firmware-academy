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

**Going deeper:** atomicity and ordering between threads, interrupts and cores, with measurements, are in [The C/C++ Memory Model and Atomics](/lessons/memory-model-and-atomics).

## Key takeaways

1. Every hardware register access goes through a `volatile`-qualified lvalue.
2. Flags shared with ISRs are `volatile` *and* accessed atomically or inside a critical section.
3. `volatile` controls the compiler, not the CPU pipeline or the bus — barriers do that.

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17), §5.1.2.3 (program execution and observable behaviour) and §6.7.3 (type qualifiers, `volatile`).
- GCC manual, section "When is a Volatile Object Accessed?".
- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), chapter on the memory model (Device and Strongly-ordered memory, barriers).
