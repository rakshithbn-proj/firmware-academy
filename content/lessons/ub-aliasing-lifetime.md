## The idea

The C standard leaves some behaviour open, in three distinct ways:

| Category | Meaning | Examples |
|---|---|---|
| **Implementation-defined** | The compiler picks a behaviour and must document it | `sizeof(int)`, whether plain `char` is signed, right shift of a negative number (arithmetic on every mainstream compiler) |
| **Unspecified** | One of several behaviours, not documented, may differ per call | order of evaluation of function arguments, `f() + g()` |
| **Undefined (UB)** | The standard imposes no requirements at all | signed overflow, out-of-bounds access, null dereference, data races, strict-aliasing violations, use after lifetime ends, shifting by ≥ the width |

The key fact about UB is not that "anything can happen at run time". It is that **the optimiser assumes it
never happens** and draws conclusions from that assumption. Those conclusions can delete your checks.

## Why it matters

Firmware moves between compilers, optimisation levels and architectures over a product's life. UB is the
largest source of "it broke when we enabled -O2 / LTO / a new GCC". In safety work, MISRA C and CERT C
exist largely to fence off UB, and a DO-178C or ISO 26262 reviewer will ask how you know there is none.
Interviewers use short UB snippets to see whether you reason like a compiler.

## What the optimiser does with UB

All the output below is real: gcc 13 on x86-64 at `-O2`, with directives removed.

**Overflow checks that test for overflow after the fact:**

```c
int will_overflow(int x) {
    return x + 1 < x;          /* "detects" overflow — but signed overflow is UB */
}
```

```text
will_overflow:
	xorl	%eax, %eax          // always returns 0
	ret
```

Since `x + 1` cannot overflow in a valid program, `x + 1 < x` is always false. GCC folds this even at
`-O0`. Check *before* the operation (`if (x == INT_MAX)`), use `__builtin_add_overflow`, or use unsigned
arithmetic, which wraps by definition.

**Null checks after a dereference:**

```c
struct dev { int irq; };
int dev_irq(struct dev *d) {
    int irq = d->irq;          /* dereference first... */
    if (d == NULL)             /* ...so the compiler may assume d != NULL */
        return -1;
    return irq;
}
```

```text
dev_irq:
	movl	(%rdi), %eax        // the NULL check is gone
	ret
```

This exact pattern caused a real Linux kernel vulnerability (a tun driver bug in 2009). The kernel is now
built with `-fno-delete-null-pointer-checks`. On a Cortex-M, address 0 is often valid flash (the vector
table), so dereferencing NULL does not even fault.

## Strict aliasing

The **effective type** rule (C11 §6.5¶7) says an object may only be accessed through an lvalue of a
compatible type, a signed or unsigned variant of it, or a character type. So the compiler may assume an
`int *` and a `float *` never point to the same object:

```c
int alias(int *i, float *f) {
    *i = 1;
    *f = 0.0f;                 /* an int and a float "cannot" be the same object */
    return *i;                 /* so -O2 returns the constant 1 */
}
```

Called with both pointers aimed at the same union member, this returned **0 at `-O0` and 1 at `-O2`**. The
generated code stores 1, returns the constant 1, and stores 0.0 afterwards.

Where this bites in firmware: casting a received byte buffer to a struct pointer
(`(struct hdr *)rx_buf`), or reading a float's bits through `*(uint32_t *)&f`. The safe idiom is
`memcpy`, which compilers turn into a single move:

```c
uint32_t float_bits(float f) {
    uint32_t u;
    memcpy(&u, &f, sizeof u);  /* well-defined; compiles to a single register move */
    return u;
}
```

```text
float_bits:
	movd	%xmm0, %eax
	ret
```

Reading through `unsigned char *` is always allowed. Union type punning is defined in C (C11 footnote 95)
but **not in C++**. In C++20 use `std::bit_cast`. The Linux kernel builds with `-fno-strict-aliasing`, and
some RTOS projects do too. That is a valid choice, but it costs some optimisation and does not make the
code portable to builds without the flag.

## Storage duration and object lifetime

| Storage duration | Lifetime | Where it lives on an MCU | Notes |
|---|---|---|---|
| Static (globals, `static` locals) | whole program | `.data` (copied from flash at start-up) or `.bss` (zeroed) | initialised before `main`; C++ dynamic initialisation order across files is unspecified |
| Automatic (locals) | until the enclosing block ends | stack | uninitialised unless you initialise them |
| Allocated (`malloc`) | until `free` | heap | often banned after init in safety code |
| Thread (`_Thread_local`) | the thread's life | per-thread block, via `TPIDR_EL0` on AArch64 | needs RTOS/C-library support on bare metal; many embedded toolchains don't set it up |

Using an object after its lifetime ends is UB even if the memory is still there:

```c
const char *format_id(int id) {
    char buf[16];
    snprintf(buf, sizeof buf, "dev%d", id);
    return buf;                /* buf's lifetime ends here: dangling pointer */
}
```

GCC warns (`function returns address of local variable [-Wreturn-local-addr]`), but only when it can see
the pattern. AddressSanitizer catches the dynamic cases:

```text
==3343==ERROR: AddressSanitizer: stack-use-after-scope on address 0x7fa736300020 ...
WRITE of size 4 at 0x7fa736300020 thread T0
```

The usual firmware version: an ISR or DMA completion writes through a pointer to a buffer that was a
local variable in a function that has since returned.

## Finding UB before the field does

1. **Warnings**: `-Wall -Wextra -Wconversion -Wcast-align -Wstrict-aliasing=2`, treated as errors in CI.
2. **Sanitizers on host builds** of your firmware logic: `-fsanitize=undefined,address`. UBSan reports
   with file and line: `ub.c:7:14: runtime error: signed integer overflow: 2147483647 + 1 cannot be
   represented in type 'int'`. On target, `-fsanitize=undefined -fsanitize-trap=undefined` turns UB into a
   trap instruction with no runtime library.
3. **Static analysis**: MISRA C checkers, CERT C rules, and sound analysers (Astrée, Polyspace Code
   Prover, Frama-C) that can *prove* the absence of some UB classes. That is the evidence certification
   asks for.
4. **Compiler flags as policy**: `-fwrapv`, `-fno-strict-aliasing` and `-fno-delete-null-pointer-checks`
   trade some optimisation for predictability. Document which ones you rely on.

## Debug this

*A CRC routine parses a packet with `struct pkt *p = (struct pkt *)(rx + 3);` and reads `p->len`
(a `uint32_t`). It works on a Cortex-M4. On a Cortex-M0+ it HardFaults. After a compiler upgrade it also
returns wrong lengths on the M4 at `-O2`.*

Diagnosis: two separate UBs. `rx + 3` is misaligned for a `uint32_t`. The M4 tolerates unaligned
`LDR`, but the M0+ faults. And reading a `char` buffer through a `struct pkt *` violates the effective-type
rule, so the optimiser may reorder the access relative to the DMA-completion write of `rx`. Fix: copy
the header out with `memcpy` and decode fields with explicit byte shifts, which handles endianness too.
Enable `-Wcast-align=strict`, and add a host test under UBSan with `-fsanitize=alignment`.

## Interview answer

> **"What's undefined behaviour, and why should a firmware engineer care?"**
> "Behaviour the standard puts no constraints on, such as signed overflow, out-of-bounds access, data races,
> strict-aliasing violations and use after lifetime. The practical danger is that the optimiser assumes
> UB never happens. `x + 1 < x` folds to false, a NULL check after a dereference is deleted, and an int
> store isn't reloaded after a float store. So code that 'worked' at -O0 breaks at -O2. I separate it from
> implementation-defined behaviour, like char signedness, which is documented and stable. To control it I
> use warnings as errors, UBSan and ASan on host builds of the logic, `memcpy` or `bit_cast` for type
> punning, and MISRA checking or a sound analyser where certification needs evidence."

## References

- ISO/IEC 9899:2011 §3.4 (behaviour definitions), §6.5¶7 (effective type), §6.2.4 (storage durations),
  Annex J.2 (list of undefined behaviour).
- GCC manual: `-fstrict-aliasing`, `-fwrapv`, `-fdelete-null-pointer-checks`, `-fsanitize=`.
- Linux kernel `Documentation/dev-tools/ubsan.rst` (v6.17).
- J. Regehr, "A Guide to Undefined Behavior in C and C++" (blog series, 2010).
