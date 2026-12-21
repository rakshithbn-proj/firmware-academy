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

## Measured: a template against the C macro

The claim "zero-cost" is checkable. Here is a minimal register-field template next to the C macro it
replaces (the full design, with access policies and typed fields, is in
[Type-Safe Register Access in C++](/lessons/cpp-type-safe-registers#step-1-a-register-with-an-access-policy)):

```cpp
template <uintptr_t Addr> struct Reg {
    static void write(uint32_t v) { *reinterpret_cast<volatile uint32_t*>(Addr) = v; }
    static uint32_t read() { return *reinterpret_cast<volatile uint32_t*>(Addr); }
};
template <typename R, unsigned Pos, unsigned Width> struct Field {
    static_assert(Pos + Width <= 32);
    static constexpr uint32_t mask = ((Width == 32) ? ~0u : ((1u << Width) - 1)) << Pos;
    static void set(uint32_t v) { R::write((R::read() & ~mask) | ((v << Pos) & mask)); }
};
using PA5_MODE = Field<Reg<0x4002'0000>, 10, 2>;

extern "C" void cpp_version() { PA5_MODE::set(0b01); }

#define MODER (*(volatile uint32_t *)0x40020000u)
extern "C" void c_version() { MODER = (MODER & ~(3u << 10)) | (1u << 10); }
```

clang 18, `-O2 -fno-exceptions -fno-rtti`, Cortex-M4. The two functions compile to the same seven
instructions:

```text
cpp_version:                    c_version:
    movs  r0, #0                    movs  r0, #0
    movt  r0, #16386                movt  r0, #16386      @ 0x40020000
    ldr   r1, [r0]                  ldr   r1, [r0]
    movs  r2, #1                    movs  r2, #1
    bfi   r1, r2, #10, #2           bfi   r1, r2, #10, #2 @ insert 2 bits at bit 10
    str   r1, [r0]                  str   r1, [r0]
    bx    lr                        bx    lr
```

That only holds with optimisation on. At `-O0` every template layer is a real call, which is why a C++
debug build can be several times larger and slower than its C equivalent. Use `-Og` for debugging, and
check the release build, not the debug build, when you argue about cost.

## Where the cost hides

Two features cost a lot more than their syntax suggests. Both are easy to measure.

**Exceptions.** Three small functions, each with an RAII guard object and an external call, compiled
both ways (object-file section sizes in bytes):

| Section | `-fno-exceptions` | `-fexceptions` |
|---|---|---|
| `.text` | 134 | 172 |
| `.ARM.extab` (unwind tables) | 0 | 88 |
| `.ARM.exidx` (index) | 24 | 24 |
| New undefined symbols | none | `__gxx_personality_v0`, `__cxa_end_cleanup` |

The code grew by 28 % even though nothing throws, because every function with a destructor needs a
cleanup path. The two new symbols pull the personality routine and the unwinder out of the C++
runtime at link time. That part is the large cost, and it depends on the toolchain, so measure it on
yours with the map file.

**Function-local statics.** A static local object with a constructor:

```cpp
extern "C" void log_static(const char *m) { static Logger l; l.log(m); }
```

compiles into a guard check (`ldrb` and `dmb`) on every call, plus calls to `__cxa_guard_acquire`,
`__cxa_guard_release` and `__cxa_atexit` on the first call. The guard functions make initialisation
thread-safe. On bare metal they may be missing (a link error), or the newlib versions may not know
about your RTOS. `__cxa_atexit` registers a destructor that will never run on a device that never exits,
and it can pull in heap-backed atexit machinery. The fixes:

- Construct long-lived objects explicitly during initialisation, before the scheduler starts, instead
  of on first use.
- Give never-destroyed singletons a trivial destructor, so no atexit registration is generated.
- Use `-fno-threadsafe-statics` only if no static local can be reached first from two threads or from an
  ISR. It removes the guard calls but not the race.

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

## Debug this

> A team converts a C sensor driver to C++. The release build no longer fits in its 64 KB flash budget:
> it grew by 21 KB. The new code is a few templates and one `Logger` class.

1. **Diff the map files, not the source.** Sort both maps by symbol size and compare. The new large
   symbols are not the templates. They are `__gxx_personality_v0`, the unwinder (`_Unwind_*`,
   `__aeabi_unwind_cpp_pr*`), `__cxa_guard_*` and atexit support.
2. **Find what pulled them in.** `-Wl,--trace-symbol=__gxx_personality_v0` (or `--cref` in the map)
   names the object file that references each one. Here: the project's C++ flags were missing
   `-fno-exceptions`, and the `Logger` was a function-local static with a non-trivial destructor.
3. **Fix the flags first:** `-fno-exceptions -fno-rtti` for all C++ sources, including third-party
   ones. Then construct the logger at initialisation. With exceptions off, a `new` that fails calls
   `std::terminate` (not a throw), so also check whether anything still calls `operator new` at all.
4. **Lock it in:** fail the build if the map contains `__gxx_personality_v0` or `operator new`, and track
   flash size per commit so the next 21 KB shows up in review, not at the end of the project.

## Interview answer

> **"Is C++ suitable for microcontrollers? What does 'zero-cost abstraction' actually mean?"**
>
> Yes, with a defined subset. Zero-cost means an abstraction compiles to what you would have written
> by hand in C, and that unused features cost nothing. Templates, `constexpr`, RAII, `enum class` and
> strong types meet that at `-O2`: I have compared register-access templates with the equivalent C macro
> and they produce identical instructions. Exceptions, RTTI, heap containers and `iostream` do not, so
> they are switched off. Thread-safe static locals and global constructors are the hidden costs people
> miss. I verify with the map file and the disassembly rather than arguing from principle, and I make
> CI fail if banned runtime symbols show up.

## Habits

- Compare the disassembly of the C and C++ versions at least once. Trust, but verify.
- Mark helpers `constexpr` and `noexcept` where possible; keep templates thin by moving non-dependent
  code into ordinary functions.
- Static allocation only: fixed-capacity containers (`std::array`, ETL-style containers).

## References

- ISO/IEC 14882:2020, *Programming languages — C++* (C++20): `constexpr`, templates and RAII semantics.
- ISO/IEC TR 18015:2006, *Technical Report on C++ Performance*.
- MISRA, *MISRA C++:2023 — Guidelines for the use of C++17 in critical systems*.
