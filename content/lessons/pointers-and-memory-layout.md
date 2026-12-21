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

## Stack overflow

The stack is fixed in size and nothing stops it growing into `.bss` or the heap. Typical culprits are
big local arrays, deep call chains and recursion. Defences:

- Size it from the linker map and static analysis (`-fstack-usage`), then add margin.
- Paint the stack with a known pattern at boot and check the high-water mark later.
- Use the MPU (or a stack-limit register such as `PSPLIM`/`MSPLIM` on ARMv8-M) to fault on
  overflow instead of corrupting memory silently.

## Key takeaways

1. `const` tables live in flash; initialized globals cost flash and RAM.
2. Respect alignment; order struct members by size; verify with `_Static_assert`.
3. Serialize multi-byte values with shifts, never by casting buffers or copying structs.
4. Budget and monitor the stack: overflow is silent until something else breaks.

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17), §6.2.8 (alignment of objects) and §6.5 ¶7 (effective type and aliasing).
- Arm, *Procedure Call Standard for the Arm Architecture* (AAPCS, IHI 0042): data alignment, endianness and stack rules.
- GCC manual, "Common Type Attributes" (`packed`, `aligned`).
