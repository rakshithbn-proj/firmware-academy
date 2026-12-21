## The bugs raw register access allows

Vendor C headers give you registers as `volatile uint32_t` and bit masks as `#define`s. The compiler
checks almost nothing:

```c
USART1->CR1 |= SPI_CR1_SPE;        /* a mask from the wrong peripheral: compiles */
GPIOA->IDR = 0x1;                  /* writing an input (read-only) register: compiles */
TIM2->PSC = 70000;                 /* 16-bit field, value silently truncated: compiles */
RCC->CFGR = (RCC->CFGR & ~0x3) | 5;  /* wrong field width, clobbers a reserved bit: compiles */
```

Each line is a bug that a code review may miss and a test may never trigger. C++ lets you encode the
register map in types so that these lines **fail to compile**, while generating the same
instructions as the C version.

## Step 1: a register with an access policy

```cpp
#include <cstdint>

struct ReadOnly  { static constexpr bool can_read = true,  can_write = false; };
struct WriteOnly { static constexpr bool can_read = false, can_write = true;  };
struct ReadWrite { static constexpr bool can_read = true,  can_write = true;  };

template <std::uintptr_t Address, typename Access = ReadWrite>
struct Reg {
    static std::uint32_t read() requires Access::can_read {
        return *reinterpret_cast<volatile std::uint32_t*>(Address);
    }
    static void write(std::uint32_t v) requires Access::can_write {
        *reinterpret_cast<volatile std::uint32_t*>(Address) = v;
    }
};

using GPIOA_IDR = Reg<0x48000010, ReadOnly>;
GPIOA_IDR::write(1);      // error: constraints not satisfied (register is read-only)
```

The address is a template parameter, so there is no object and no pointer stored anywhere: each
access compiles to a load or store at a constant address. The C++20 `requires` clauses remove
`write()` from read-only registers. On C++17, `static_assert` inside the function does the same job.

## Step 2: typed fields

A field knows its register, position, width and access, and only accepts values of its own type:

```cpp
template <typename R, unsigned Pos, unsigned Width, typename T = std::uint32_t>
struct Field {
    static_assert(Pos + Width <= 32, "field outside the register");
    static constexpr std::uint32_t mask = ((Width == 32) ? ~0u : ((1u << Width) - 1u)) << Pos;

    static void write(T value) {                       // read-modify-write of this field only
        auto raw = static_cast<std::uint32_t>(value);
        R::write((R::read() & ~mask) | ((raw << Pos) & mask));
    }
    static T read() { return static_cast<T>((R::read() & mask) >> Pos); }
};

enum class ClockSource : std::uint32_t { Hsi = 0, Hse = 1, Pll = 2 };

using RCC_CFGR = Reg<0x40021004>;
using RCC_CFGR_SW = Field<RCC_CFGR, 0, 2, ClockSource>;

RCC_CFGR_SW::write(ClockSource::Pll);   // ok
RCC_CFGR_SW::write(5);                  // error: int is not a ClockSource
```

The enum makes illegal values unrepresentable: there is no `ClockSource` with value 5. For numeric
fields, a `constexpr` helper can reject out-of-range constants at compile time:

```cpp
template <std::uint32_t V>
consteval std::uint32_t prescaler() {
    static_assert(V >= 1 && V <= 65536, "PSC is 16 bits: divide by 1..65536");
    return V - 1;
}
TIM2_PSC::write(prescaler<72>());       // ok
TIM2_PSC::write(prescaler<70000>());    // compile error with the message above
```

## Step 3: writing several fields in one access

Writing three fields of `CR1` with three read-modify-writes is slow, and on some registers it is
wrong: enabling a peripheral before its mode is configured. Libraries such as Kvasir, `regbits` and
modm let you combine field values into one write:

```cpp
apply(write(USART1_CR1_M,  WordLength::Bits8),
      write(USART1_CR1_PCE, Parity::None),
      write(USART1_CR1_UE,  Enable::On));      // one read, one combined write
```

The combination is computed at compile time into a single mask and value. The emitted code is a load,
an AND, an ORR and a store, exactly what you would write by hand.

## Step 4: check the generated code

The whole approach rests on the claim "same instructions as C". Verify it rather than assume it:
compile both versions with your real flags (`-Os` or `-O2`) and compare. Compiler Explorer
(godbolt.org) with `arm-none-eabi-gcc` makes this a two-minute check. With optimization on, every
`Reg::read`/`write` inlines to a single `ldr`/`str` at a constant address. At `-O0` the abstraction
costs calls, so debug builds usually use `-Og`.

## Where the register map comes from

Writing these definitions by hand for a whole chip is error-prone. Generate them from the vendor's
**SVD file**, the XML description of every peripheral, register and field that debuggers also use.
Tools such as `svd2rust` (for Rust) and several C++ generators turn an SVD into typed definitions.
Generated code also keeps names consistent with the reference manual.

## When it is worth it

Typed registers pay off in drivers that live for years and are touched by many people, and in
safety-related code where misuse must be impossible rather than unlikely. For a quick prototype, the
vendor's C headers are fine. Either way, keep register access inside the driver layer, so the
choice affects a few files rather than the whole codebase.

## References

- Arm, *CMSIS-SVD* specification (System View Description: registers, fields and access types).
- ISO/IEC TR 18015:2006, *Technical Report on C++ Performance*, chapter on hardware addressing.
- ISO/IEC 14882:2020 (C++20), on `constexpr` and templates.
