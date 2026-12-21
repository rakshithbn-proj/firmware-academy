## Where your variables live

A linked firmware image is split into sections. Knowing which one an object lands in tells you whether
it costs flash, RAM, or both.

| Section | Contents | Lives in |
|---|---|---|
| `.text` | code | flash |
| `.rodata` | `const` data, string literals | flash |
| `.data` | initialized globals/statics (`int x = 5;`) | RAM, with initial values copied from flash at startup |
| `.bss` | zero-initialized globals/statics (`int y;`) | RAM, zeroed at startup |
| stack | locals, return addresses, saved registers | RAM, grows down on Cortex-M |
| heap | `malloc` allocations | RAM, often avoided entirely |

`.data` costs **both** flash (the initial image) and RAM. A large lookup table that never changes
should be `const` so it stays in `.rodata` and costs no RAM. Many embedded projects forbid the heap
after initialization: fragmentation and non-deterministic timing are hard to test away.

### Measuring it: one keyword, 512 bytes of RAM

```c
uint16_t sine_table[256] = { 0, 804, 1608, 2410 /* ... */ };   // tbl_ram.c
const uint16_t sine_table[256] = { 0, 804, 1608, 2410 /* ... */ };   // tbl_rom.c
```

Compiled with clang for Cortex-M4 at `-O2`, `llvm-size` (or `arm-none-eabi-size`) reports:

```text
   text    data     bss     dec     hex filename
     22     512       0     534     216 tbl_ram.o
    534       0       0     534     216 tbl_rom.o
```

Flash use is `text + data` in both cases. RAM use is `data + bss`: 512 bytes without `const`, none with it.
Run the size tool on the final ELF in CI and fail the build when RAM grows unexpectedly; how to read
the map file behind these numbers is in
[The Cross-Compilation Pipeline](/lessons/compilation-pipeline#reading-a-map-file).

## Pointers to hardware

A pointer is an address. Peripheral registers are just addresses with side effects:

```c
volatile uint32_t *const GPIOA_ODR = (volatile uint32_t *)0x48000014u;
*GPIOA_ODR |= (1u << 5);
```

Read declarations right to left: `GPIOA_ODR` is a **const pointer** (the address never changes) to a
**volatile uint32_t** (every access really happens).

## Alignment

A type's **alignment** is the address multiple it must start on, usually its size: `uint32_t` on a
4-byte boundary. Cortex-M3/M4 can perform some unaligned accesses in hardware, slowly; Cortex-M0 and
instructions such as `LDM`/`STM`/`LDRD` **fault** on unaligned addresses.

The compiler inserts padding to keep members aligned:

```c
struct sample {      // sizeof == 12
    uint8_t  id;     // offset 0, then 3 bytes padding
    uint32_t value;  // offset 4
    uint16_t flags;  // offset 8, then 2 bytes tail padding
};
```

Ordering members from largest to smallest (`value`, `flags`, `id`) shrinks it to 8 bytes. Check
with `sizeof` and `offsetof`, and lock assumptions in with `_Static_assert`.

## Packed structs: handle with care

`__attribute__((packed))` removes padding so a struct matches a wire format byte for byte. The costs:

- Member accesses may become slow byte-by-byte loads, or fault on cores without unaligned support.
- Taking the address of a packed member (`&pkt->value`) produces a possibly misaligned pointer;
  dereferencing it elsewhere is undefined behaviour (GCC warns with `-Waddress-of-packed-member`).
- Layout still depends on the host's endianness.

## Endianness

Cortex-M is almost always **little-endian**: the least significant byte is stored at the lowest
address. Network protocols and many sensors are **big-endian**. Never `memcpy` a struct onto the
wire and hope; serialize explicitly with shifts, which works on any host:

```c
static inline void put_be32(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v >> 24);
    p[1] = (uint8_t)(v >> 16);
    p[2] = (uint8_t)(v >> 8);
    p[3] = (uint8_t)v;
}

static inline uint32_t get_le16(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8);
}
```

Casting a `uint8_t` buffer to `uint32_t *` is doubly wrong: the buffer may be misaligned, and it
violates C's strict-aliasing rules.

## Strict aliasing: the optimiser trusts your types

C lets the compiler assume that pointers to incompatible types (other than character types) never
point to the same object. This function writes through a `float *` that actually points at the same
word as `u`:

```c
uint32_t bump_bad(uint32_t *u, float *f) {
    *u = 1;
    *f = 2.0f;          // the compiler may assume this does not change *u
    return *u;
}
/* called as bump_bad(&x, (float *)&x) */
```

Built with GCC on x86-64 and run:

```text
gcc -O0:  bump_bad: 0x40000000     (the bits of 2.0f, as the author expected)
gcc -O2:  bump_bad: 0x00000001     (the compiler returned the constant it stored first)
```

Both are allowed: the program has undefined behaviour, so the optimiser's answer is as valid as the
debug build's. To reinterpret bytes, copy them:

```c
static inline uint32_t float_bits(float f) { uint32_t u; memcpy(&u, &f, sizeof u); return u; }
```

Compilers turn a fixed-size `memcpy` into a register move or plain loads. Character pointers
(`uint8_t *`, `unsigned char *`) may alias anything, which is why byte-wise parsing is always legal.
Some projects build with `-fno-strict-aliasing` as a safety net (the Linux kernel does); write code
that does not need it.

## Arrays are not pointers, except when they are

An array used in an expression, or declared as a function parameter, **decays** to a pointer to its
first element. Then `sizeof` measures the pointer:

```c
void clear(uint8_t buf[64]) { memset(buf, 0, sizeof buf); }   // clears 4 bytes on Cortex-M, not 64
```

Clang warns (`-Wsizeof-array-argument`, on by default); GCC warns with `-Wsizeof-array-argument` too.
Pass the length explicitly (`void clear(uint8_t *buf, size_t len)`), or wrap fixed-size buffers in a
struct, which does not decay and whose `sizeof` is what you expect.

## Stack overflow

The stack is fixed in size and nothing stops it growing into `.bss` or the heap. Typical culprits are
big local arrays, deep call chains and recursion. Defences:

- Size it from the linker map and static analysis (`-fstack-usage`), then add margin.
- Paint the stack with a known pattern at boot and check the high-water mark later (code and method
  in [Debugging Memory Corruption](/lessons/memory-corruption-debugging#detect-it-on-the-target)).
- Use the MPU (or a stack-limit register such as `PSPLIM`/`MSPLIM` on ARMv8-M) to fault on
  overflow instead of corrupting memory silently.

## Debug this

> A packet parser that has run for years on a Cortex-M4 HardFaults on the first packet after being
> ported to a Cortex-M0+. The code did not change.

```c
struct hdr { uint32_t seq; uint32_t len; uint64_t timestamp; };

uint64_t ts_bad(const uint8_t *buf) {                   // buf[0] is a type byte, the header follows
    const struct hdr *h = (const struct hdr *)(buf + 1);
    return h->timestamp + h->seq;
}
```

1. **Read the fault.** On Armv6-M there are no fault status registers: every fault is a HardFault.
   Take the stacked PC from the exception frame (the method is in
   [HardFault Analysis](/lessons/hardfault-analysis#step-2-where-the-stacked-frame)); it points into `ts_bad`.
2. **Read the instruction at that PC.** Clang for Cortex-M0+ emits `ldr r2, [r0, r1]` with `r0 = buf`
   and `r1 = 1`: a word load from an odd address. Armv6-M faults on every unaligned word access.
3. **Why it "worked" before.** On the Cortex-M4 the same source compiles to `ldr.w r1, [r0, #1]`,
   and Armv7-M performs unaligned `LDR` in hardware (slowly). The bug was always there: the cast is
   undefined behaviour, and on the M4 a different compiler or option (`LDRD`, `LDM`, or setting
   `UNALIGN_TRP`) would have faulted too.
4. **Fix:** `memcpy` the header into an aligned local, or parse each field with byte shifts
   (`get_le32`). Both compile to byte loads where the core needs them and are correct everywhere.
   Then grep the code base for casts from `uint8_t *` to wider pointer types: there is rarely only one.

## Interview answer

> **"Where do the variables in a C firmware image live, and what can go wrong with pointers?"**
>
> Code and `const` data go in flash (`.text`, `.rodata`), initialised globals in `.data`, which costs
> flash for the initial values and RAM for the copy, zeroed globals in `.bss`, and locals on a
> fixed-size stack. I check the split with the size tool in CI. With pointers, the bugs I look for are
> casting byte buffers to wider types (misaligned on cores that fault, and a strict-aliasing violation
> that the optimiser can exploit), `sizeof` on a decayed array parameter, packed-struct member
> addresses, and stack overflow, which corrupts silently unless the MPU or a stack-limit register
> catches it. For wire formats I serialise explicitly with shifts or `memcpy`.

## Key takeaways

1. `const` tables live in flash; initialized globals cost flash and RAM.
2. Respect alignment; order struct members by size; verify with `_Static_assert`.
3. Serialize multi-byte values with shifts, never by casting buffers or copying structs.
4. Budget and monitor the stack: overflow is silent until something else breaks.

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17), §6.2.8 (alignment of objects) and §6.5 ¶7 (effective type and aliasing).
- Arm, *Procedure Call Standard for the Arm Architecture* (AAPCS, IHI 0042): data alignment, endianness and stack rules.
- GCC manual, "Common Type Attributes" (`packed`, `aligned`).
