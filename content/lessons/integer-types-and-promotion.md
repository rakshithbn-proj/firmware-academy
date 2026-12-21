## Why `int` is the wrong default

C's basic types have **implementation-defined sizes**: `int` is 16 bits on an MSP430 or AVR and 32 bits
on a Cortex-M. Code that assumes a size works on one part and silently breaks on the next. Firmware
deals in registers, protocol fields and sensor values whose widths are fixed by hardware, so say so.

## `<stdint.h>` types

| Type | Meaning | Use it for |
|---|---|---|
| `uint8_t`, `int16_t`, `uint32_t` … | exactly N bits | registers, packet fields, buffers |
| `uint_least16_t` | at least 16 bits, smallest available | large tables where memory matters |
| `uint_fast16_t` | at least 16 bits, fastest for the CPU | loop counters, local arithmetic |
| `uintptr_t` | can hold a pointer as an integer | address arithmetic, alignment checks |
| `size_t` | result of `sizeof`, object sizes | lengths and indices |

On a 32-bit MCU, `uint_fast8_t` is often 32 bits: arithmetic on a full register avoids extra
masking instructions. `<inttypes.h>` provides matching `printf` macros such as `PRIu32`.

## Integer promotion

Before arithmetic, any type narrower than `int` (`char`, `short`, `uint8_t`, `uint16_t` on a
32-bit target) is **promoted to `int`** if `int` can represent all its values. Two classic traps:

```c
uint8_t a = 0xF0;
if ((uint8_t)~a == 0x0F) { }   // true
if (~a == 0x0F) { }            // FALSE: ~a is computed on int 0x000000F0 → 0xFFFFFF0F
```

```c
uint8_t len = 200, extra = 100;
uint8_t total = len + extra;   // 300 computed as int, then truncated to 44 on assignment
```

The arithmetic itself is fine; the **truncation on assignment** or the **comparison against an
unpromoted constant** is where the bug appears. Cast the result back to the narrow type when you mean
modular 8-bit or 16-bit arithmetic.

## Usual arithmetic conversions

When the two operands of a binary operator have different types, both are converted to a common type.
The dangerous case is **mixing signed and unsigned of the same rank**: the signed operand converts to
unsigned.

```c
int32_t  t = -1;
uint32_t n = 1;
if (t < n) { }   // FALSE: -1 becomes 0xFFFFFFFF, which is not < 1
```

Compilers warn about this with `-Wsign-compare` (part of `-Wextra`). Keep both sides of a comparison
the same signedness, or cast deliberately after checking the range.

## Undefined behaviour you must avoid

- **Signed overflow** is undefined. `INT32_MAX + 1` may wrap, trap, or let the optimizer delete
  your overflow check entirely. Unsigned arithmetic is defined to wrap modulo 2^N.
- **Shifting by ≥ the width** of the promoted type (`x << 32` on a 32-bit int) is undefined.
- **Left-shifting into or past the sign bit** of a signed value is undefined: write `1u << 31`, not
  `1 << 31`.
- **Right-shifting a negative signed value** is implementation-defined (usually arithmetic). Use
  unsigned types for bit work.

## Timer wrap-around done right

Free-running tick counters wrap. Unsigned subtraction handles it for free:

```c
uint32_t start = ticks;
/* … */
if ((uint32_t)(ticks - start) >= TIMEOUT_TICKS) { /* timed out */ }
```

Even when `ticks` has wrapped past zero, the modular difference is the elapsed time, as long as the
interval is shorter than the counter's period. Comparing `ticks >= start + TIMEOUT_TICKS` breaks at
the wrap.

## Key takeaways

1. Use exact-width `stdint.h` types for anything whose width the hardware or a protocol defines.
2. Narrow types promote to `int` before arithmetic; cast back when you want narrow results.
3. Never mix signed and unsigned in comparisons without thinking; enable `-Wall -Wextra`.
4. Do bit operations and wrap-around arithmetic on unsigned types.

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17), §6.3.1.1 (integer promotions), §6.3.1.8 (usual arithmetic conversions) and §7.20 (`<stdint.h>`).
- SEI CERT, *SEI CERT C Coding Standard*, rules INT30-C to INT36-C.
- MISRA, *MISRA C:2023*, the essential type model (Rules 10.1–10.8).
