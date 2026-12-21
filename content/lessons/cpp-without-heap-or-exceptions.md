## Why firmware turns these off

Exceptions, RTTI and the heap are the three C++ features most firmware disables, for concrete
reasons:

- **Exceptions** need unwind tables and a runtime that walks the stack. On a Cortex-M that is often
  10–30 KB of flash. Worse for real-time code, the time a `throw` takes depends on stack depth and is
  hard to bound.
- **RTTI** (`typeid`, `dynamic_cast`) stores type information for every polymorphic class. It costs
  flash and is rarely needed.
- **The heap** (`new`, `std::vector`, `std::string`) brings fragmentation, which means allocation can
  fail hours or weeks into operation. Its timing is also unpredictable. Many coding standards
  (MISRA C++, AUTOSAR C++14, JSF) forbid dynamic allocation after initialization.

Turning them off does not mean giving up C++. Classes, templates, `constexpr`, RAII, namespaces,
`enum class`, references and lambdas all keep working at no run-time cost.

## Toolchain flags

```sh
arm-none-eabi-g++ -std=c++20 -fno-exceptions -fno-rtti -fno-threadsafe-statics \
  -fno-use-cxa-atexit -ffunction-sections -fdata-sections ...
```

- `-fno-exceptions`: `throw` and `try` become compile errors in your code. A standard-library
  function that would throw (for example `std::vector::at` out of range) ends in `std::terminate()`
  instead, so avoid the throwing APIs.
- `-fno-rtti`: `dynamic_cast` and `typeid` stop working. Virtual functions still work.
- `-fno-threadsafe-statics`: function-local statics are initialized without guard locks. Do this only
  when such statics cannot be first used from two threads at once, or initialize them before the
  scheduler starts.
- `-fno-use-cxa-atexit`: destructors of global objects are not registered to run at exit. Firmware
  never exits, so the registration code is wasted.

Then check that nothing pulls the heap in anyway. Link with `-Wl,--wrap=malloc` (or define `malloc`
to trap) and look for `operator new` and `__cxa_` symbols in the map file. A single
`std::function` holding a large lambda, or one `std::string`, is enough to bring `malloc` back.

## Static allocation patterns

### Objects with static storage

The simplest pattern: every long-lived object is a global or a function-local static, created once.

```cpp
static Uart     debug_uart{USART2, 115200};
static Logger   logger{debug_uart};
static SensorHub sensors{i2c1, logger};
```

Order matters: globals in different translation units are constructed in an unspecified order (the
"static initialization order fiasco"). Keep constructors trivial, and do hardware setup in an
explicit `init()` called from `main()` in the order you choose.

### Placement new into reserved storage

When an object must be created later, for example after reading configuration, reserve correctly
aligned storage and construct into it:

```cpp
#include <new>

alignas(Modem) static std::byte modem_storage[sizeof(Modem)];
static Modem* modem = nullptr;

void start_modem(const Config& cfg) {
    modem = new (modem_storage) Modem{cfg.apn, cfg.band};   // no heap involved
}
```

Placement `new` only calls the constructor at the address you give. You are responsible for
alignment, for not constructing twice, and for calling `modem->~Modem()` if you ever destroy it.
`std::optional<Modem>` does the same job with those rules handled for you, and is usually the better
choice.

### Fixed-capacity containers and pools

Replace `std::vector<T>` with a container whose capacity is a template parameter and whose storage
lives inside the object: ETL's `etl::vector<T, N>`, `std::array` plus a count, or a small
`static_vector` of your own. For objects created and destroyed at run time (messages, connections),
use a **pool**: a fixed array of slots with a free list. Allocation and release are O(1) and cannot
fragment.

```cpp
template <typename T, std::size_t N>
class Pool {
    union Slot { Slot* next; alignas(T) std::byte storage[sizeof(T)]; };
    Slot slots_[N];
    Slot* free_ = nullptr;
public:
    Pool() { for (auto& s : slots_) { s.next = free_; free_ = &s; } }
    template <typename... Args> T* create(Args&&... args) {
        if (!free_) return nullptr;                        // pool empty: caller handles it
        Slot* s = free_; free_ = s->next;
        return new (s->storage) T(std::forward<Args>(args)...);
    }
    void destroy(T* p) {
        p->~T();
        auto* s = reinterpret_cast<Slot*>(p); s->next = free_; free_ = s;
    }
};
```

In an RTOS, protect `create`/`destroy` with a critical section, or give each pool a single owning
task.

## Reporting errors without exceptions

Without exceptions, errors travel through return values. Make them hard to ignore:

```cpp
enum class Error : uint8_t { Timeout, Nack, BusFault, Crc };

[[nodiscard]] std::expected<uint16_t, Error> read_temperature();   // C++23; tl::expected before

auto t = read_temperature();
if (!t) {
    log_error(t.error());
    return;
}
use(*t);
```

- `[[nodiscard]]` makes the compiler warn when a caller drops the result.
- `std::expected<T, E>` carries either a value or an error, with no heap and no unwinding. On
  older toolchains, `tl::expected` or a small `Result<T, E>` struct does the same.
- Keep error enums small and specific to the layer; translate them at module boundaries rather than
  letting a driver's `Nack` leak up to the UI.

Truly unrecoverable conditions (a corrupted invariant, an impossible state) should go to one
`fatal()` function that logs context, stores it in no-init RAM and resets. That is the embedded
equivalent of an uncaught exception, and it is easier to diagnose.

## What you keep

Virtual functions still work without RTTI and cost a vtable pointer per object plus an indirect
call. Templates, `constexpr`, RAII lock guards and strong types cost nothing at run time. The
discipline is not "avoid C++" but "know which features allocate or unwind, and keep those out".

**Going deeper:** what classes, virtual functions and moves cost at the machine level is in [The C++ Object Model: Layout, Virtual Dispatch and Move Semantics](/lessons/cpp-object-model).

## References

- GCC manual, "Options Controlling C++ Dialect" (`-fno-exceptions`, `-fno-rtti`).
- ISO/IEC 14882:2024 (C++23), `std::expected` (§22.8).
- H. Sutter, *Zero-overhead deterministic exceptions: Throwing values* (WG21 P0709).
- Embedded Template Library (etlcpp.com): fixed-capacity containers without dynamic allocation.
