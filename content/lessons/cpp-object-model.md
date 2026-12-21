## The idea

C++ adds features on top of C structs. Each one has a precise, predictable cost in bytes and cycles, set
by the platform ABI. The Itanium C++ ABI is used by GCC and Clang on Linux, on AArch64 (AAPCS64 refines
it) and on Arm embedded targets (the Arm C++ ABI is closely based on it):

| Feature | Memory cost | Run-time cost |
|---|---|---|
| Non-virtual member function | none (an ordinary function with a hidden `this`) | an ordinary call, usually inlined |
| Inheritance without virtuals | base subobject laid out first; empty bases cost nothing | none |
| First virtual function | one **vptr** per object, one **vtable** per class in read-only memory | indirect call; blocks inlining unless devirtualised |
| RTTI (`dynamic_cast`, `typeid`) | type-info objects and name strings per polymorphic class | string or hierarchy comparisons at `dynamic_cast` |
| Exceptions | unwind tables (`.ARM.exidx`, `.eh_frame`) | zero on the happy path; expensive and unbounded when thrown |
| Templates | one copy of the code per instantiation | none (often faster than the virtual alternative) |

`-fno-exceptions -fno-rtti` and the reasons for them are covered in *C++ Without the Heap or
Exceptions*. This lesson covers what remains: layout, dispatch and ownership.

## Why it matters

GPU runtimes, Arm reference software, robotics stacks (ROS 2) and NVIDIA DRIVE code are written in C++.
Interviews for those teams ask you to predict `sizeof`, explain how a virtual call works, and write a
correct move constructor. In firmware the same knowledge decides whether an abstraction fits in a 64 KB
part, and whether a driver interface costs one indirect branch per byte.

**Background:** [Zero-Cost Abstractions in Embedded C++](/lessons/cpp-zero-cost-abstractions) and [C++ Without the Heap or Exceptions](/lessons/cpp-without-heap-or-exceptions) cover the firmware subset of C++; this lesson explains what the compiler builds from it.

## Layout and the vptr

```cpp
struct Plain {            // no virtual functions: same layout as a C struct
    uint8_t  id;
    uint32_t value;
};

struct Sensor {           // one virtual function adds a hidden vptr
    virtual ~Sensor() = default;
    virtual int32_t read() = 0;
    uint8_t id = 0;
};

struct Thermistor final : Sensor {
    int32_t read() override { return raw * 10; }
    int32_t raw = 0;
};
```

Measured with g++ on x86-64: `sizeof(Plain)` = 8 (`value` at offset 4 after 3 bytes of padding),
`sizeof(Sensor)` = 16, `sizeof(Thermistor)` = 16. On a 32-bit Arm target, `sizeof(Sensor)` = 8, which was
checked with a `static_assert` compiled for `armv7m-none-eabi`. The vptr is the **first** member, so on a
64-bit target a `Thermistor` is laid out as: vptr at 0, `id` at 8, padding, `raw` at 12 (the AArch64 code
below loads `raw` from offset 12).

Consequences:

- A polymorphic class is not a C struct anymore. Never overlay one on a register block or a wire format,
  and never `memcpy` it.
- Adding the first virtual function to a struct changes its size and every field offset, an ABI break
  for anything that shares it with C or firmware on another core.

## How a virtual call works

```cpp
int32_t poll(Sensor &s) { return s.read(); }          // indirect call through the vtable
int32_t poll_final(Thermistor &t) { return t.read(); } // 'final': devirtualised and inlined
```

Clang for AArch64 at `-O2`:

```text
_Z4pollR6Sensor:
	ldr	x8, [x0]            // load the vptr from the object
	ldr	x1, [x8, #16]       // load slot 2 of the vtable (after the two destructor entries)
	br	x1                  // tail-call through it
_Z10poll_finalR10Thermistor:
	ldr	w8, [x0, #12]       // raw
	add	w8, w8, w8, lsl #2  // raw * 5
	lsl	w0, w8, #1          // * 2  (= raw * 10, fully inlined)
	ret
```

A virtual call costs **two dependent loads and an indirect branch**. On a big core that is a few cycles
when predicted, but it **prevents inlining**, and inlining is where most of C++'s zero-cost abstraction
comes from. On a Cortex-M with flash wait states, the vtable load may also miss. `final` on the class (or
LTO with whole-program visibility) lets the compiler devirtualise.

## Alternatives to virtual dispatch

| Technique | Binding | When to use |
|---|---|---|
| Virtual functions | run time | a set of implementations chosen at run time (plug-in sensors, transport drivers) |
| Function-pointer table (C-style ops struct) | run time | C interoperability; the Linux `file_operations` pattern |
| CRTP (static polymorphism) | compile time | one implementation per build; hot paths |
| Templates / concepts | compile time | generic algorithms over types (ring buffers of any element type) |

CRTP binds the derived type at compile time, with no vptr and full inlining:

```cpp
template <typename Derived>
struct SensorBase {
    int32_t sample() { return static_cast<Derived *>(this)->read_raw() * 10; }
};
struct Adc : SensorBase<Adc> {
    int32_t read_raw() { return *reinterpret_cast<volatile int32_t *>(0x40012000u); }
};
```

The cost of templates is **code size**: every instantiation is separate code. Watch the map file, and
move type-independent code into a non-template base.

## Ownership and move semantics

C++11 separates *copying* a value from *moving* it. A move leaves the source in a valid but unspecified
state, typically empty. For resources such as DMA buffers, peripheral handles and locks, copying is
usually a bug and moving transfers ownership:

```cpp
class DmaBuffer {
public:
    explicit DmaBuffer(std::size_t n) : data_(new uint8_t[n]), size_(n) {}
    ~DmaBuffer() { delete[] data_; }

    DmaBuffer(const DmaBuffer &) = delete;            // copying a DMA buffer is a bug
    DmaBuffer &operator=(const DmaBuffer &) = delete;

    DmaBuffer(DmaBuffer &&other) noexcept             // move: steal, then leave other empty
        : data_(std::exchange(other.data_, nullptr)), size_(std::exchange(other.size_, 0)) {}
    DmaBuffer &operator=(DmaBuffer &&other) noexcept {
        if (this != &other) {
            delete[] data_;
            data_ = std::exchange(other.data_, nullptr);
            size_ = std::exchange(other.size_, 0);
        }
        return *this;
    }
    std::size_t size() const { return size_; }

private:
    uint8_t *data_;
    std::size_t size_;
};
```

After `DmaBuffer b = std::move(a);` the program printed `a.size()=0 b.size()=64`. The **rule of five**:
if you write any of destructor, copy constructor, copy assignment, move constructor or move assignment,
decide about all five. Mark moves `noexcept`, or containers will copy instead of moving.

Better still is the **rule of zero**. Hold the resource in a type that already manages it, and write
none of the five:

```cpp
class Frame {                       // rule of zero: no destructor, copy or move written by hand
    std::unique_ptr<uint8_t[]> data_;
    std::size_t size_;
public:
    explicit Frame(std::size_t n) : data_(std::make_unique<uint8_t[]>(n)), size_(n) {}
    std::size_t size() const { return size_; }
};                                  // move-only, automatically, because unique_ptr is
```

`std::unique_ptr` is the same size as a raw pointer with the default deleter, and costs nothing at run
time. `std::shared_ptr` adds a separately allocated control block with **atomic** reference counts. It is
rarely appropriate in firmware. In heap-free firmware the same ideas apply with a custom deleter that
returns the object to a static pool.

## Callbacks: function pointers vs `std::function`

A C callback is a function pointer plus a `void *context`. That is cheap, but the types are unchecked.
`std::function` type-erases any callable but **may allocate on the heap** when the callable is too large
for its internal buffer. Avoid it in ISRs and heap-free code. Alternatives are a template parameter, a
function-pointer-plus-context pair wrapped in a small type, or a fixed-capacity delegate.

## Debug this

*After adding `virtual void dump()` "for debugging" to a `struct ImageHeader` that is also parsed by the
boot ROM, the bootloader rejects every image as corrupt. Nothing else changed.*

Diagnosis: the first virtual function added an 8-byte vptr at offset 0 (4 bytes on 32-bit Arm). Every
field moved, and the header's on-flash layout no longer matches the ROM's C definition. Keep
wire-format and hardware-shared structs as trivially copyable standard-layout types, and guard them with
`static_assert(std::is_standard_layout_v<ImageHeader> && sizeof(ImageHeader) == 64)`.

## Interview answer

> **"How does a virtual function call work, and what does it cost?"**
> "Each polymorphic object has a hidden vptr, normally at offset 0, pointing to its class's vtable in
> read-only memory. A virtual call loads the vptr, loads the function pointer from a fixed slot, and
> branches indirectly. On AArch64 that's `ldr`, `ldr`, `br`. The direct cost is small when predicted. The
> real cost is that the compiler can't inline across it, and it adds a pointer to every object and breaks
> C layout compatibility. If the type is known at compile time, `final`, LTO devirtualisation or CRTP
> give static dispatch. In firmware I keep hardware- and wire-shared structs non-polymorphic, and use
> unique ownership with move-only types so resources can't be accidentally copied."

## References

- Itanium C++ ABI, §2 "Data Layout" and §2.5 "Virtual Table Layout" (itanium-cxx-abi.github.io).
- Arm, *C++ ABI for the Arm Architecture* (IHI 0041).
- ISO C++ [class.copy.ctor], [class.copy.assign] (move semantics), [utility.exchange].
- C++ Core Guidelines C.20–C.21 (rule of zero, rule of five) and R.20–R.21 (`unique_ptr` ownership).
