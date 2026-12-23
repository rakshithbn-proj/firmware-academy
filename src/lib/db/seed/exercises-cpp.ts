// C++20 exercises (PW-24). The learner writes `solution.hpp`; the harness includes it, so templates and
// class definitions can be tested directly. Compiled with -fno-exceptions -fno-rtti, like most firmware.
import type { SeedExercise } from "./exercises-content";

const HARNESS = `#include <cstdio>
#include <cstdint>
#include <cstddef>
#include <type_traits>
#include <utility>
#define CHECK(name, ...) do { if (__VA_ARGS__) std::printf("PASS %s\\n", name); else std::printf("FAIL %s\\n", name); } while (0)
#define CHECK_EQ(name, got, want) do { unsigned long long g_ = (unsigned long long)(got), w_ = (unsigned long long)(want); \\
  if (g_ == w_) std::printf("PASS %s\\n", name); else std::printf("FAIL %s: got 0x%llx, want 0x%llx\\n", name, g_, w_); } while (0)
`;

export const cppExercises: SeedExercise[] = [
  {
    slug: "cpp-irq-guard",
    lessonSlug: "cpp-zero-cost-abstractions",
    title: "RAII guard for interrupt masking",
    difficulty: "core",
    language: "cpp",
    promptMd: `Write \`IrqGuard\`: its constructor masks interrupts and its destructor restores the **previous** state, so
early returns and nesting can't leave interrupts in the wrong state.

The harness simulates the CPU and provides, before including your file:

- \`uint32_t irq_save()\`: returns the current PRIMASK (0 = enabled) and masks interrupts.
- \`void irq_restore(uint32_t primask)\`: puts a saved PRIMASK back.

Requirements:

- A guard created while interrupts are already masked must leave them masked when it ends.
- The guard must be neither copyable nor movable: a copy would restore the state twice.`,
    starter: `#pragma once
#include <cstdint>

class IrqGuard {
public:
    IrqGuard() { /* TODO: save the state and mask */ }
    ~IrqGuard() { /* TODO: restore the saved state */ }
    /* TODO: forbid copying */
};
`,
    tests:
      HARNESS +
      `static uint32_t primask = 0;
static int restores = 0;
inline uint32_t irq_save() { uint32_t old = primask; primask = 1; return old; }
inline void irq_restore(uint32_t v) { primask = v; ++restores; }
#include "solution.hpp"
static uint32_t inside = 0;
static int early(bool bail) {
    IrqGuard g;
    inside = primask;
    if (bail) return 1;
    return 2;
}
int main() {
    { IrqGuard g; CHECK_EQ("masked inside the scope", primask, 1u); }
    CHECK_EQ("enabled again after the scope", primask, 0u);
    CHECK_EQ("restored exactly once", restores, 1);
    early(true);
    CHECK_EQ("early return: masked inside", inside, 1u);
    CHECK_EQ("early return: restored", primask, 0u);
    {
        IrqGuard outer;
        { IrqGuard inner; }
        CHECK_EQ("inner guard leaves the outer mask in place", primask, 1u);
    }
    CHECK_EQ("outer guard restores", primask, 0u);
    primask = 1;
    { IrqGuard g; }
    CHECK_EQ("already masked by the caller: stays masked", primask, 1u);
    CHECK("not copyable", !std::is_copy_constructible_v<IrqGuard> && !std::is_copy_assignable_v<IrqGuard>);
    CHECK("not movable", !std::is_move_constructible_v<IrqGuard> && !std::is_move_assignable_v<IrqGuard>);
    return 0;
}
`,
    solution: `#pragma once
#include <cstdint>

class IrqGuard {
public:
    IrqGuard() : saved_(irq_save()) {}
    ~IrqGuard() { irq_restore(saved_); }
    IrqGuard(const IrqGuard&) = delete;             // also suppresses the implicit moves
    IrqGuard& operator=(const IrqGuard&) = delete;

private:
    uint32_t saved_;
};
`,
    hints: [
      "Keep the value irq_save() returned in a member; don't assume it was 0.",
      "The destructor restores that member. It runs on every path out of the scope, including early returns.",
      "Declare the copy constructor and copy assignment as = delete. With those declared, no move operations are generated.",
    ],
  },
  {
    slug: "cpp-static-vector",
    lessonSlug: "cpp-without-heap-or-exceptions",
    title: "A fixed-capacity vector without the heap",
    difficulty: "stretch",
    language: "cpp",
    promptMd: `Implement \`StaticVector<T, N>\`: up to \`N\` elements stored inside the object, no heap.

- \`bool push_back(const T&)\` constructs a copy at the end; when full it returns \`false\` and changes nothing.
- \`bool pop_back()\` destroys the last element; returns \`false\` when empty.
- \`clear()\` and the destructor destroy every live element, once each.
- \`size()\`, \`operator[]\`, \`begin()\` and \`end()\`.

Slots without an element must **not** hold a constructed \`T\`: \`T\` may have no default constructor, and constructing
\`N\` objects up front would run code the caller never asked for. Copying the container is out of scope; leave it deleted.`,
    starter: `#pragma once
#include <cstddef>
#include <new>

template <typename T, std::size_t N>
class StaticVector {
public:
    StaticVector() = default;
    StaticVector(const StaticVector&) = delete;
    StaticVector& operator=(const StaticVector&) = delete;
    ~StaticVector() { /* TODO */ }

    bool push_back(const T& v) { (void)v; return false; /* TODO */ }
    bool pop_back() { return false; /* TODO */ }
    void clear() { /* TODO */ }

    std::size_t size() const { return size_; }
    T& operator[](std::size_t i) { return *slot(i); }
    T* begin() { return slot(0); }
    T* end() { return slot(size_); }

private:
    T* slot(std::size_t i) { return reinterpret_cast<T*>(storage_) + i; }
    alignas(T) std::byte storage_[N * sizeof(T)];
    std::size_t size_ = 0;
};
`,
    tests:
      HARNESS +
      `#include "solution.hpp"
static int live = 0, made = 0;
struct Msg {
    int id;
    explicit Msg(int i) : id(i) { ++live; ++made; }
    Msg(const Msg& o) : id(o.id) { ++live; ++made; }
    ~Msg() { --live; }
};
int main() {
    {
        StaticVector<Msg, 3> v;
        CHECK_EQ("no element constructed up front", made, 0);
        CHECK_EQ("starts empty", v.size(), 0);
        CHECK("pop on empty is refused", !v.pop_back());
        CHECK("push succeeds until full", v.push_back(Msg{1}) && v.push_back(Msg{2}) && v.push_back(Msg{3}));
        CHECK("push on full is refused", !v.push_back(Msg{4}));
        CHECK_EQ("size stays at capacity", v.size(), 3);
        CHECK_EQ("exactly three live elements", live, 3);
        int sum = 0;
        if (v.size() == 3) for (Msg& m : v) sum = sum * 10 + m.id;
        CHECK_EQ("elements in order", sum, 123);
        CHECK("pop destroys one", v.pop_back() && live == 2 && v.size() == 2);
        CHECK("slot is reusable", v.push_back(Msg{9}) && v[2].id == 9);
        v.clear();
        CHECK("clear destroys all", made > 0 && live == 0 && v.size() == 0);
        v.push_back(Msg{5});
        v.push_back(Msg{6});
    }
    CHECK("destructor destroys the rest", made > 0 && live == 0);
    struct alignas(16) Wide { uint32_t w[4]; };
    StaticVector<Wide, 2> a;
    CHECK("storage is aligned for T", a.push_back(Wide{}) && reinterpret_cast<std::uintptr_t>(a.begin()) % 16 == 0);
    return 0;
}
`,
    solution: `#pragma once
#include <cstddef>
#include <new>

template <typename T, std::size_t N>
class StaticVector {
public:
    StaticVector() = default;
    StaticVector(const StaticVector&) = delete;
    StaticVector& operator=(const StaticVector&) = delete;
    ~StaticVector() { clear(); }

    bool push_back(const T& v) {
        if (size_ == N) return false;
        new (storage_ + size_ * sizeof(T)) T(v);   // construct in place; no allocation
        ++size_;
        return true;
    }
    bool pop_back() {
        if (size_ == 0) return false;
        --size_;
        slot(size_)->~T();
        return true;
    }
    void clear() {
        while (pop_back()) {}
    }

    std::size_t size() const { return size_; }
    T& operator[](std::size_t i) { return *slot(i); }
    T* begin() { return slot(0); }
    T* end() { return slot(size_); }

private:
    T* slot(std::size_t i) { return reinterpret_cast<T*>(storage_) + i; }
    alignas(T) std::byte storage_[N * sizeof(T)];
    std::size_t size_ = 0;
};
`,
    hints: [
      "Placement new constructs into memory you already own: new (address) T(value).",
      "Destroying is an explicit destructor call, slot(i)->~T(). Assigning to a slot that holds no object is not construction.",
      "Write clear() in terms of pop_back(), and the destructor in terms of clear(): one place that destroys.",
    ],
  },
  {
    slug: "cpp-typed-register-field",
    lessonSlug: "cpp-type-safe-registers",
    title: "Register fields the compiler can check",
    difficulty: "core",
    language: "cpp",
    promptMd: `Complete a typed register layer. The harness provides a simulated bus: \`uint32_t bus_read(uint32_t addr)\` and
\`void bus_write(uint32_t addr, uint32_t value)\`.

- \`Reg<Addr, Access>\`: \`read()\` exists only when \`Access::can_read\`, \`write()\` only when \`Access::can_write\`. Use a
  \`requires\` clause, so misuse fails to compile.
- \`Field<R, Pos, Width, T>\`:
  - \`mask\`: a \`static constexpr uint32_t\` covering the field, also for \`Width == 32\`.
  - \`write(T)\`: read-modify-write of this field only; bits of the value that don't fit must not leak out.
  - \`read()\`: the field as a \`T\`.

The harness asks the compiler whether a forbidden call is valid; the starter allows all of them.`,
    starter: `#pragma once
#include <cstdint>

struct ReadOnly  { static constexpr bool can_read = true,  can_write = false; };
struct WriteOnly { static constexpr bool can_read = false, can_write = true;  };
struct ReadWrite { static constexpr bool can_read = true,  can_write = true;  };

template <uint32_t Addr, typename Access = ReadWrite>
struct Reg {
    static uint32_t read() { return bus_read(Addr); }        /* TODO: only when readable */
    static void write(uint32_t v) { bus_write(Addr, v); }    /* TODO: only when writable */
};

template <typename R, unsigned Pos, unsigned Width, typename T = uint32_t>
struct Field {
    static constexpr uint32_t mask = 0;                      /* TODO */
    static void write(T value) { R::write(static_cast<uint32_t>(value)); /* TODO */ }
    static T read() { return static_cast<T>(R::read()); /* TODO */ }
};
`,
    tests:
      HARNESS +
      `static uint32_t mem[4];
static int reads = 0, writes = 0;
inline uint32_t bus_read(uint32_t a) { ++reads; return mem[a / 4]; }
inline void bus_write(uint32_t a, uint32_t v) { ++writes; mem[a / 4] = v; }
#include "solution.hpp"
enum class Clock : uint32_t { Hsi = 0, Hse = 1, Pll = 2 };
using CFGR = Reg<0>;
using IDR = Reg<4, ReadOnly>;
using KEYR = Reg<8, WriteOnly>;
using SW = Field<CFGR, 4, 2, Clock>;
using PRE = Field<CFGR, 8, 4>;
using ALL = Field<CFGR, 0, 32>;
template <typename R> constexpr bool can_write = requires { R::write(0u); };
template <typename R> constexpr bool can_read = requires { R::read(); };
template <typename F, typename V> constexpr bool accepts = requires(V v) { F::write(v); };
int main() {
    CHECK_EQ("mask of a 2-bit field at 4", SW::mask, 0x30u);
    CHECK_EQ("mask of a full-width field", ALL::mask, 0xFFFFFFFFu);
    mem[0] = 0xFFFFFFFFu;
    SW::write(Clock::Hse);
    CHECK_EQ("write changes only its field", mem[0], 0xFFFFFFDFu);
    CHECK("one read and one write per field write", reads == 1 && writes == 1);
    CHECK("read returns the enum", SW::read() == Clock::Hse);
    mem[0] = 0;
    PRE::write(0x1Fu);
    CHECK_EQ("oversized value is masked", mem[0], 0xF00u);
    mem[1] = 0xABCDu;
    CHECK_EQ("read-only register reads", IDR::read(), 0xABCDu);
    CHECK("read-only register has no write()", can_read<IDR> && !can_write<IDR>);
    CHECK("write-only register has no read()", can_write<KEYR> && !can_read<KEYR>);
    CHECK("an enum field rejects plain integers", accepts<SW, Clock> && !accepts<SW, int>);
    return 0;
}
`,
    solution: `#pragma once
#include <cstdint>

struct ReadOnly  { static constexpr bool can_read = true,  can_write = false; };
struct WriteOnly { static constexpr bool can_read = false, can_write = true;  };
struct ReadWrite { static constexpr bool can_read = true,  can_write = true;  };

template <uint32_t Addr, typename Access = ReadWrite>
struct Reg {
    static uint32_t read() requires Access::can_read { return bus_read(Addr); }
    static void write(uint32_t v) requires Access::can_write { bus_write(Addr, v); }
};

template <typename R, unsigned Pos, unsigned Width, typename T = uint32_t>
struct Field {
    static_assert(Width >= 1 && Pos + Width <= 32, "field outside the register");
    static constexpr uint32_t mask = (Width == 32 ? ~0u : (1u << (Width % 32)) - 1u) << Pos;
    static void write(T value) {
        R::write((R::read() & ~mask) | ((static_cast<uint32_t>(value) << Pos) & mask));
    }
    static T read() { return static_cast<T>((R::read() & mask) >> Pos); }
};
`,
    hints: [
      "The clause goes after the parameter list: static void write(uint32_t v) requires Access::can_write { ... }",
      "Shifting a 32-bit value by 32 is undefined, so handle Width == 32 separately in the mask.",
      "Field::write reads once, clears the mask, ORs in the shifted and masked value, and writes once.",
    ],
  },
  {
    slug: "cpp-result-type",
    lessonSlug: "cpp-without-heap-or-exceptions",
    title: "Result<T, E>: errors without exceptions",
    difficulty: "core",
    language: "cpp",
    promptMd: `\`std::expected\` needs C++23. Build a small \`Result<T, E>\` for trivially copyable types, then use it.

- \`Result::ok(value)\` and \`Result::fail(error)\` create one; \`has_value()\` and \`explicit operator bool\` test it.
- \`value()\` and \`error()\` return what is stored; \`value_or(fallback)\` never fails.
- \`and_then(f)\`: on success returns \`f(value())\`, which is itself a \`Result\` with the same error type. On failure it
  passes the error on **without calling \`f\`**.
- Mark the class \`[[nodiscard]]\`, so dropping a result gives a warning.

Then implement \`read_temp_centi(bus)\`: \`bus()\` returns \`Result<uint16_t, Err>\` with the raw sensor word. Bit 0 set means
the CRC failed: return \`Err::Crc\`. Otherwise return \`(raw >> 4) * 25 / 4\`, the temperature in hundredths of a degree.`,
    starter: `#pragma once
#include <cstdint>

enum class Err : uint8_t { Timeout, Nack, Crc };

template <typename T, typename E>
class Result {
public:
    static Result ok(T v) { Result r; r.value_ = v; return r; }
    static Result fail(E e) { Result r; r.error_ = e; return r; }
    bool has_value() const { return true; /* TODO */ }
    explicit operator bool() const { return has_value(); }
    T value() const { return value_; }
    E error() const { return error_; }
    T value_or(T fallback) const { (void)fallback; return value_; /* TODO */ }

    template <typename F>
    auto and_then(F f) const -> decltype(f(T{})) { return f(value_); /* TODO */ }

private:
    T value_{};
    E error_{};
};

template <typename Bus>
Result<int32_t, Err> read_temp_centi(Bus bus) {
    (void)bus;
    return Result<int32_t, Err>::ok(0); /* TODO */
}
`,
    tests:
      HARNESS +
      `#include "solution.hpp"
using R16 = Result<uint16_t, Err>;
using R32 = Result<int32_t, Err>;
int main() {
    auto good = R16::ok(7);
    auto bad = R16::fail(Err::Nack);
    CHECK("ok has a value", good.has_value() && good && good.value() == 7);
    CHECK("fail has none", !bad.has_value() && !bad);
    CHECK("the error is kept", !bad && bad.error() == Err::Nack);
    CHECK("an ok value of 0 is still ok", R16::ok(0).has_value());
    CHECK_EQ("value_or on success", good.value_or(99), 7);
    CHECK_EQ("value_or on failure", bad.value_or(99), 99);
    int calls = 0;
    auto twice = [&](uint16_t v) { ++calls; return R32::ok(v * 2); };
    CHECK_EQ("and_then chains a success", good.and_then(twice).value(), 14);
    calls = 0;
    auto r = bad.and_then(twice);
    CHECK("and_then skips the call on failure", calls == 0 && !r && r.error() == Err::Nack);
    auto t = read_temp_centi([] { return R16::ok(0x1900); });
    CHECK("0x1900 is 25.00 degrees", t && t.value() == 2500);
    auto crc = read_temp_centi([] { return R16::ok(0x1901); });
    CHECK("bit 0 set reports a CRC error", !crc && crc.error() == Err::Crc);
    auto to = read_temp_centi([] { return R16::fail(Err::Timeout); });
    CHECK("a bus error passes through", !to && to.error() == Err::Timeout);
    return 0;
}
`,
    solution: `#pragma once
#include <cstdint>

enum class Err : uint8_t { Timeout, Nack, Crc };

template <typename T, typename E>
class [[nodiscard]] Result {
public:
    static Result ok(T v) { Result r; r.value_ = v; r.ok_ = true; return r; }
    static Result fail(E e) { Result r; r.error_ = e; return r; }
    bool has_value() const { return ok_; }
    explicit operator bool() const { return ok_; }
    T value() const { return value_; }
    E error() const { return error_; }
    T value_or(T fallback) const { return ok_ ? value_ : fallback; }

    template <typename F>
    auto and_then(F f) const -> decltype(f(T{})) {
        if (!ok_) return decltype(f(T{}))::fail(error_);
        return f(value_);
    }

private:
    T value_{};
    E error_{};
    bool ok_ = false;
};

template <typename Bus>
Result<int32_t, Err> read_temp_centi(Bus bus) {
    using Out = Result<int32_t, Err>;
    return bus().and_then([](uint16_t raw) {
        if (raw & 1u) return Out::fail(Err::Crc);
        return Out::ok((raw >> 4) * 25 / 4);
    });
}
`,
    hints: [
      "Store an explicit ok flag. Neither a value of 0 nor the first enumerator can mean \"no value\".",
      "In and_then the return type is decltype(f(T{})); build the failure with that type's fail(error_).",
      "read_temp_centi is one and_then on the bus result: check the CRC bit, then convert.",
    ],
  },
  {
    slug: "cpp-move-only-handle",
    lessonSlug: "cpp-object-model",
    title: "Move-only ownership of a DMA channel",
    difficulty: "core",
    language: "cpp",
    promptMd: `A DMA channel must have exactly one owner and must be released exactly once. Write \`DmaChannel\`:

- \`static DmaChannel acquire()\` takes a channel with \`int dma_alloc()\`, which returns a channel number or -1.
- The destructor calls \`void dma_free(int ch)\`, but only if the object owns a channel.
- Copying is forbidden. **Moving** transfers ownership and leaves the source empty.
- Move assignment releases the channel it already held; assigning an object to itself changes nothing.
- \`valid()\`, \`id()\` (-1 when empty) and \`int release()\`, which gives up ownership without freeing.

Mark the move operations \`noexcept\`. The harness provides \`dma_alloc\` and \`dma_free\` and detects leaks and double frees.`,
    starter: `#pragma once

class DmaChannel {
public:
    DmaChannel() = default;
    static DmaChannel acquire() { DmaChannel c; c.ch_ = dma_alloc(); return c; }
    /* TODO: destructor, no copies, move constructor, move assignment */

    bool valid() const { return ch_ >= 0; }
    int id() const { return ch_; }
    int release() { return ch_; /* TODO */ }

private:
    int ch_ = -1;
};
`,
    tests:
      HARNESS +
      `static bool used[2];
static int bad_free = 0;
inline int dma_alloc() { for (int i = 0; i < 2; ++i) if (!used[i]) { used[i] = true; return i; } return -1; }
inline void dma_free(int ch) { if (ch < 0 || ch > 1 || !used[ch]) ++bad_free; else used[ch] = false; }
static int in_use() { return used[0] + used[1]; }
#include "solution.hpp"
int main() {
    { DmaChannel a = DmaChannel::acquire(); CHECK("acquire owns a channel", a.valid() && in_use() == 1); }
    CHECK_EQ("the destructor frees it", in_use(), 0);
    used[0] = used[1] = false;
    {
        DmaChannel a = DmaChannel::acquire();
        int id = a.id();
        DmaChannel b = std::move(a);
        CHECK("move construction transfers ownership", b.id() == id && !a.valid() && in_use() == 1);
    }
    CHECK("no double free after a move", bad_free == 0 && in_use() == 0);
    used[0] = used[1] = false;
    {
        DmaChannel a = DmaChannel::acquire(), b = DmaChannel::acquire();
        int id = b.id();
        a = std::move(b);
        CHECK("move assignment frees the old channel", a.id() == id && in_use() == 1);
        CHECK("the source is empty", !b.valid() && b.id() == -1);
        DmaChannel& same = a;
        a = std::move(same);
        CHECK("self-move keeps the channel", a.id() == id && in_use() == 1);
    }
    CHECK("everything is freed once", bad_free == 0 && in_use() == 0);
    used[0] = used[1] = false;
    {
        DmaChannel a = DmaChannel::acquire(), b = DmaChannel::acquire(), c = DmaChannel::acquire();
        CHECK("exhaustion gives an empty handle", b.valid() && !c.valid());
    }
    CHECK("an empty handle frees nothing", bad_free == 0 && in_use() == 0);
    used[0] = used[1] = false;
    { DmaChannel a = DmaChannel::acquire(); int id = a.release(); CHECK("release gives up ownership", id == 0 && !a.valid()); }
    CHECK("a released channel stays allocated", in_use() == 1);
    CHECK("not copyable", !std::is_copy_constructible_v<DmaChannel> && !std::is_copy_assignable_v<DmaChannel>);
    CHECK("moves are noexcept", !std::is_copy_constructible_v<DmaChannel> && std::is_nothrow_move_constructible_v<DmaChannel> &&
                                    std::is_nothrow_move_assignable_v<DmaChannel>);
    return 0;
}
`,
    solution: `#pragma once

class DmaChannel {
public:
    DmaChannel() = default;
    static DmaChannel acquire() { DmaChannel c; c.ch_ = dma_alloc(); return c; }
    ~DmaChannel() { reset(); }
    DmaChannel(const DmaChannel&) = delete;
    DmaChannel& operator=(const DmaChannel&) = delete;
    DmaChannel(DmaChannel&& o) noexcept : ch_(o.release()) {}
    DmaChannel& operator=(DmaChannel&& o) noexcept {
        if (this != &o) {
            reset();
            ch_ = o.release();
        }
        return *this;
    }

    bool valid() const { return ch_ >= 0; }
    int id() const { return ch_; }
    int release() {
        int c = ch_;
        ch_ = -1;
        return c;
    }

private:
    void reset() {
        if (ch_ >= 0) dma_free(ch_);
        ch_ = -1;
    }
    int ch_ = -1;
};
`,
    hints: [
      "Write release() first: return the id and set the member to -1. Both move operations can use it.",
      "The destructor must check valid(): a moved-from object is destroyed too.",
      "In move assignment, check this != &o, free the current channel, then take the other one.",
    ],
  },
  {
    slug: "cpp-delegate",
    lessonSlug: "cpp-object-model",
    title: "A heap-free callback (delegate)",
    difficulty: "stretch",
    language: "cpp",
    promptMd: `\`std::function\` may allocate, so it doesn't belong in a driver. Write a two-pointer callback type instead.

\`Delegate<R(Args...)>\` holds an object pointer and a pointer to a small static function (the "thunk"):

- \`Delegate::from<&Class::method>(object)\` calls \`object.method(args...)\`.
- \`Delegate::from<&function>()\` calls a free function.
- \`explicit operator bool\`: false when default-constructed.
- \`operator()(args...)\` makes the call. Calling an empty delegate is a caller error and isn't tested.

It must be trivially copyable and exactly two pointers in size, so a table of handlers can sit in a static array.`,
    starter: `#pragma once

template <typename Sig> class Delegate;

template <typename R, typename... Args>
class Delegate<R(Args...)> {
public:
    Delegate() = default;

    template <auto Method, typename C>
    static Delegate from(C& object) { (void)object; return {}; /* TODO */ }

    template <auto Function>
    static Delegate from() { return {}; /* TODO */ }

    explicit operator bool() const { return thunk_ != nullptr; }
    R operator()(Args... args) const { return thunk_(object_, args...); }

private:
    using Thunk = R (*)(void*, Args...);
    void* object_ = nullptr;
    Thunk thunk_ = nullptr;
};
`,
    tests:
      HARNESS +
      `#include "solution.hpp"
struct Uart {
    int base;
    int total = 0;
    int on_rx(int byte) { total += byte; return base + byte; }
};
static int plain(int x) { return x * 3; }
static int stopped = 0;
static void stop() { ++stopped; }
using Cb = Delegate<int(int)>;
static int call(const Cb& c, int v) { return c ? c(v) : -1; }
int main() {
    Uart a{100}, b{200};
    CHECK("empty by default", !Cb{});
    Cb ca = Cb::from<&Uart::on_rx>(a), cb = Cb::from<&Uart::on_rx>(b);
    CHECK_EQ("calls the method on its object", call(ca, 5), 105);
    CHECK_EQ("two objects stay separate", call(cb, 7), 207);
    CHECK("object state changes", a.total == 5 && b.total == 7);
    CHECK_EQ("free function", call(Cb::from<&plain>(), 4), 12);
    Cb copy = ca;
    call(copy, 1);
    CHECK_EQ("a copy refers to the same object", a.total, 6);
    auto s = Delegate<void()>::from<&stop>();
    if (s) s();
    CHECK_EQ("void return, no arguments", stopped, 1);
    CHECK("two pointers, trivially copyable", ca && sizeof(Cb) == 2 * sizeof(void*) && std::is_trivially_copyable_v<Cb>);
    return 0;
}
`,
    solution: `#pragma once

template <typename Sig> class Delegate;

template <typename R, typename... Args>
class Delegate<R(Args...)> {
public:
    Delegate() = default;

    template <auto Method, typename C>
    static Delegate from(C& object) {
        Delegate d;
        d.object_ = &object;
        d.thunk_ = [](void* o, Args... args) -> R { return (static_cast<C*>(o)->*Method)(args...); };
        return d;
    }

    template <auto Function>
    static Delegate from() {
        Delegate d;
        d.thunk_ = [](void*, Args... args) -> R { return Function(args...); };
        return d;
    }

    explicit operator bool() const { return thunk_ != nullptr; }
    R operator()(Args... args) const { return thunk_(object_, args...); }

private:
    using Thunk = R (*)(void*, Args...);
    void* object_ = nullptr;
    Thunk thunk_ = nullptr;
};
`,
    hints: [
      "The method is a template argument, so it is known at compile time and needs no storage. Only the object pointer does.",
      "A lambda without captures converts to a plain function pointer; use one as the thunk.",
      "Inside the thunk, cast the void* back to C* and call (ptr->*Method)(args...).",
    ],
  },
];
