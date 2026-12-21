## The promise and the fine print

"Zero-cost" means **you don't pay at run time for abstractions you use instead of hand-written C**, and
you don't pay for features you don't use. That is true for a large part of C++, and false for a few
features that firmware projects therefore switch off.

| Usually free at run time | Has a real cost on a microcontroller |
|---|---|
| classes, `constexpr`, templates, inline functions | exceptions (unwind tables, runtime, heap for the exception object) |
| `enum class`, strong types, references | RTTI (`dynamic_cast`, `typeid` tables) |
| RAII destructors | heap-based containers (`std::vector`, `std::string`) and `new` |
| `std::array`, `std::span`, `std::optional` (no heap) | `iostream` (tens of KB of flash) |
| lambdas (without `std::function`) | virtual calls in hot paths (indirect call, blocks inlining); template bloat if unchecked |

Typical flags: `-fno-exceptions -fno-rtti`, no `new` after initialisation, and `-Os` or `-O2`
with link-time optimisation. Check the map file and disassembly instead of guessing.

## constexpr: do the work at compile time

```cpp
constexpr uint32_t baud_divider(uint32_t clk_hz, uint32_t baud) {
    return (clk_hz + baud / 2) / baud;          // rounded
}
static_assert(baud_divider(16'000'000, 115'200) == 139);

constexpr auto crc_table = [] {
    std::array<uint8_t, 256> t{};
    for (int i = 0; i < 256; ++i) {
        uint8_t c = i;
        for (int b = 0; b < 8; ++b) c = (c & 0x80) ? (c << 1) ^ 0x07 : c << 1;
        t[i] = c;
    }
    return t;
}();                                             // computed by the compiler, stored in flash
```

`static_assert` turns configuration mistakes into build errors instead of field failures.

## Templates for type-safe registers

```cpp
template <uintptr_t Addr>
struct Reg {
    static void write(uint32_t v) { *reinterpret_cast<volatile uint32_t*>(Addr) = v; }
    static uint32_t read() { return *reinterpret_cast<volatile uint32_t*>(Addr); }
};

template <typename R, unsigned Pos, unsigned Width>
struct Field {
    static_assert(Pos + Width <= 32);
    static constexpr uint32_t mask = ((Width == 32) ? ~0u : ((1u << Width) - 1)) << Pos;
    static void set(uint32_t v) { R::write((R::read() & ~mask) | ((v << Pos) & mask)); }
};

using GPIOA_MODER = Reg<0x4002'0000>;
using PA5_MODE    = Field<GPIOA_MODER, 10, 2>;

PA5_MODE::set(0b01);   // compiles to the same load/and/or/store as the C macro version
```

The address, position and width are compile-time constants, so the optimiser folds everything. A typo
like `Field<GPIOA_MODER, 31, 2>` fails to compile.

## Strong types stop unit bugs

```cpp
enum class Milliseconds : uint32_t {};
enum class Ticks : uint32_t {};

void delay(Milliseconds ms);
delay(Milliseconds{10});     // OK
// delay(10);                // error: no implicit conversion from int
```

Each type is still a plain `uint32_t` in registers: the protection exists only at compile time.

## RAII for locks, interrupts and ownership

```cpp
class CriticalSection {
public:
    CriticalSection() : primask_(__get_PRIMASK()) { __disable_irq(); }
    ~CriticalSection() { __set_PRIMASK(primask_); }      // restore, don't blindly enable
    CriticalSection(const CriticalSection&) = delete;
    CriticalSection& operator=(const CriticalSection&) = delete;
private:
    uint32_t primask_;
};

void push(uint8_t b) {
    CriticalSection cs;          // interrupts off
    if (count_ == size_) return; // early return? still restored
    buf_[head_] = b; /* … */
}                                // destructor restores PRIMASK here
```

Every exit path restores the interrupt state, including early returns. That is the C bug this pattern
eliminates. The same idea gives you mutex guards, chip-select guards (`SpiTransaction` asserts CS in
its constructor and releases it in the destructor) and exclusive ownership of a peripheral through a
move-only handle.

**Going deeper:** object layout, virtual dispatch, move semantics and ownership are in [The C++ Object Model: Layout, Virtual Dispatch and Move Semantics](/lessons/cpp-object-model).

## Habits

- Compare the disassembly of the C and C++ versions at least once. Trust, but verify.
- Mark helpers `constexpr` and `noexcept` where possible; keep templates thin by moving non-dependent
  code into ordinary functions.
- Static allocation only: fixed-capacity containers (`std::array`, ETL-style containers).

## References

- ISO/IEC 14882:2020, *Programming languages — C++* (C++20): `constexpr`, templates and RAII semantics.
- ISO/IEC TR 18015:2006, *Technical Report on C++ Performance*.
- MISRA, *MISRA C++:2023 — Guidelines for the use of C++17 in critical systems*.
