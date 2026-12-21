## Registers are bit fields

Peripheral control registers pack many independent settings into one word. Firmware constantly needs
to set, clear, toggle and test individual bits without disturbing the others.

| Operation | Idiom | Example |
|---|---|---|
| Set bit n | `reg \|= (1u << n);` | enable a clock gate |
| Clear bit n | `reg &= ~(1u << n);` | disable an interrupt |
| Toggle bit n | `reg ^= (1u << n);` | blink an LED |
| Test bit n | `if (reg & (1u << n))` | check a status flag |

Always shift an **unsigned** constant (`1u`). `1 << 31` shifts into the sign bit of a signed
`int`, which is undefined behaviour.

## Multi-bit fields

To write a 3-bit field at position 4 (bits 6:4):

```c
#define MODE_Pos   4u
#define MODE_Msk   (0x7u << MODE_Pos)

uint32_t v = REG;
v &= ~MODE_Msk;                         // clear the field
v |= (mode << MODE_Pos) & MODE_Msk;     // insert the new value, masked
REG = v;                                // single write back
```

Reading it back: `mode = (REG & MODE_Msk) >> MODE_Pos;`

## Read-modify-write hazards

`REG |= bit` is three steps: load, OR, store. If an interrupt modifies the same register between the
load and the store, its change is lost. Mitigations:

- **Dedicated set/clear registers** — e.g. STM32 `GPIOx->BSRR` sets or resets pins with a single
  write, no read needed.
- **Bit-banding** (Cortex-M3/M4): each bit of a region is aliased to its own word address; writing
  that word changes exactly one bit atomically.
- Disable interrupts around the RMW sequence (a short critical section).

## Write-1-to-clear flags

Many status registers clear a flag when you **write a 1** to it. Doing `SR |= FLAG` would read all
currently-set flags and write them back as 1s — clearing *every* pending flag, not just yours. Write the
mask directly instead: `SR = FLAG;`.

## Useful tricks

- Is `x` a power of two? `x && !(x & (x - 1))`
- Lowest set bit: `x & -x` (on unsigned)
- Count set bits: `__builtin_popcount(x)`; leading zeros: `__builtin_clz(x)` (maps to Cortex-M `CLZ`).

## Avoid C bit-fields for registers

`struct { unsigned en:1; unsigned mode:3; }` looks neat, but bit order, padding and access width are
implementation-defined. A compiler may perform a byte access to a register that requires 32-bit access.
Use masks and shifts for hardware; reserve bit-fields for internal data where layout doesn't matter.

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17), §6.5.7 (bitwise shift operators) and §6.7.2.1 (bit-field layout is implementation-defined).
- H. S. Warren, *Hacker's Delight*, 2nd edition (Addison-Wesley, 2012).
- Arm, *CMSIS-Core* documentation, "Peripheral Access" (field masks and position macros).
