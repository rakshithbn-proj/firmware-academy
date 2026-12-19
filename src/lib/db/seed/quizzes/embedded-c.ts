import type { QuizQuestion } from "../../schema";

export const embeddedCQuizzes: Record<string, QuizQuestion[]> = {
  "volatile-and-mmio": [
    {
      question: "A polling loop `while ((UART_SR & TXFE) == 0) {}` hangs forever at -O2 but works at -O0. What is the most likely cause?",
      choices: [
        "The UART clock is disabled at higher optimization levels",
        "`UART_SR` is not accessed through a `volatile` lvalue, so the compiler hoisted the load out of the loop",
        "The loop needs a `__NOP()` to give the hardware time to update",
        "-O2 reorders the bits inside the status register",
      ],
      answerIndex: 1,
      explanation:
        "Without `volatile` the compiler may assume nothing else changes the register, read it once, and spin on the cached value. `volatile` makes every read a real bus access.",
    },
    {
      question: "Which of these does `volatile` guarantee?",
      choices: [
        "Each read and write in the source happens, in order relative to other volatile accesses",
        "`counter++` on the variable is atomic",
        "A memory barrier is emitted around each access",
        "Non-volatile accesses are not reordered around it",
      ],
      answerIndex: 0,
      explanation:
        "`volatile` only constrains the compiler: every access is performed as written. It does not make read-modify-write atomic, emit barriers, or order ordinary accesses.",
    },
    {
      question: "An ISR sets `rx_ready = 1;` and the main loop polls it. What is the minimum correct declaration?",
      choices: [
        "`static uint8_t rx_ready;`",
        "`const uint8_t rx_ready;`",
        "`volatile uint8_t rx_ready;`",
        "`register uint8_t rx_ready;`",
      ],
      answerIndex: 2,
      explanation:
        "The main loop must re-read the flag every iteration, so it must be `volatile`. A single byte is written atomically on Cortex-M; larger or multi-field shared data also needs a critical section.",
    },
    {
      question: "In a CMSIS-style peripheral struct, why are members like `uint32_t _reserved[4];` included?",
      choices: [
        "To reserve stack space for the driver",
        "To align the struct to a cache line",
        "To keep later registers at the exact offsets given in the datasheet",
        "To store shadow copies of write-only registers",
      ],
      answerIndex: 2,
      explanation:
        "The struct is overlaid on the peripheral's base address, so every member must sit at its register's documented offset. Reserved padding fills the gaps in the register map.",
    },
    {
      question: "On a Cortex-M7 with a write buffer, you write a peripheral register and must be sure it has taken effect before continuing. What do you add?",
      choices: [
        "Another `volatile` qualifier on the pointer",
        "A data synchronization barrier such as `__DSB()`",
        "A `static` qualifier on the register definition",
        "Nothing: volatile writes always complete before the next instruction",
      ],
      answerIndex: 1,
      explanation:
        "`volatile` stops the compiler from removing or reordering the access, but the CPU and bus may still buffer it. A barrier (`__DSB()`) waits for outstanding memory accesses to complete.",
    },
    {
      question: "How should a read-only hardware status register typically be declared in a vendor header?",
      choices: ["`const uint32_t SR;`", "`volatile const uint32_t SR;`", "`uint32_t SR;`", "`static volatile uint32_t SR;`"],
      answerIndex: 1,
      explanation:
        "`const` stops your code writing it, while `volatile` keeps every read real, because the hardware changes the value. Both qualifiers together describe a read-only register.",
    },
  ],

  "bit-manipulation": [
    {
      question: "Which expression clears bit 3 of `reg` without touching other bits?",
      choices: ["`reg |= (1u << 3);`", "`reg ^= (1u << 3);`", "`reg &= ~(1u << 3);`", "`reg = ~(1u << 3);`"],
      answerIndex: 2,
      explanation:
        "AND with the inverted mask keeps every bit except bit 3, which is forced to 0. `= ~mask` would overwrite the whole register.",
    },
    {
      question: "Why write `1u << 31` rather than `1 << 31`?",
      choices: [
        "`1u` is faster on Cortex-M",
        "Shifting a 1 into the sign bit of a signed `int` is undefined behaviour",
        "`1 << 31` produces 0 on all compilers",
        "The `u` suffix makes the constant 64 bits wide",
      ],
      answerIndex: 1,
      explanation:
        "`1` is a signed int; shifting it into the sign bit is undefined. `1u` is unsigned, so the shift is well defined and yields 0x80000000.",
    },
    {
      question: "A field occupies bits 6:4 of `REG` (`MODE_Msk = 0x7u << 4`). How do you read its value?",
      choices: ["`REG & MODE_Msk`", "`(REG >> 4) | 0x7u`", "`(REG & MODE_Msk) >> 4`", "`REG << 4 & 0x7u`"],
      answerIndex: 2,
      explanation: "Mask off the other bits first, then shift the field down to bit 0 to get a value in the range 0–7.",
    },
    {
      question: "A status register's flags are write-1-to-clear. You want to clear only `OVR`. What should you write?",
      choices: ["`SR |= OVR;`", "`SR &= ~OVR;`", "`SR = OVR;`", "`SR ^= OVR;`"],
      answerIndex: 2,
      explanation:
        "`SR |= OVR` reads every set flag and writes them all back as 1s, clearing all of them. Writing only the mask clears exactly that flag; 0 bits are ignored.",
    },
    {
      question: "Main code does `GPIOA->ODR |= PIN5;` while an ISR toggles PIN6 on the same port. What can go wrong?",
      choices: [
        "Nothing: `|=` is a single atomic instruction",
        "The ISR can run between the load and store, and its change to PIN6 is overwritten",
        "The compiler refuses to compile `|=` on a volatile register",
        "PIN5 and PIN6 will be swapped",
      ],
      answerIndex: 1,
      explanation:
        "`|=` is load, modify, store. An interrupt in between modifies the register, then main stores its stale copy. Use a set/reset register (BSRR), bit-banding, or a critical section.",
    },
    {
      question: "Why are C bit-fields (`unsigned en:1;`) discouraged for describing hardware registers?",
      choices: [
        "They are not allowed with `volatile`",
        "Bit order, padding and access width are implementation-defined",
        "They only work for fields of 8 bits or fewer",
        "They always generate slower code than masks",
      ],
      answerIndex: 1,
      explanation:
        "The compiler chooses bit ordering and may access the register with a byte-sized load or store, which some peripherals reject. Masks and shifts make the access explicit.",
    },
  ],

  "integer-types-and-promotion": [
    {
      question: "Your code assumes `int` is 32 bits and now must run on a 16-bit MSP430. Which type should hold a 32-bit register value?",
      choices: ["`long`", "`int`", "`uint32_t`", "`unsigned`"],
      answerIndex: 2,
      explanation:
        "`uint32_t` is exactly 32 bits on every platform that provides it. `int` and `unsigned` vary with the target; `long` is at least 32 bits but may be 64.",
    },
    {
      question: "With `uint8_t a = 0xF0;` on a 32-bit MCU, what is the value of `~a`?",
      choices: ["0x0F", "0xFFFFFF0F as an `int` (that is, -241)", "0xF0", "It is undefined behaviour"],
      answerIndex: 1,
      explanation:
        "`a` is promoted to `int` before `~`, so all 32 bits are inverted: 0xFFFFFF0F, which is -241 as a signed int. Cast back with `(uint8_t)~a` to get 0x0F.",
    },
    {
      question: "`int32_t t = -1; uint32_t n = 1;` What does `t < n` evaluate to?",
      choices: [
        "1 (true), because -1 < 1",
        "0 (false), because `t` converts to unsigned 0xFFFFFFFF",
        "It does not compile",
        "It is undefined behaviour",
      ],
      answerIndex: 1,
      explanation:
        "Mixing signed and unsigned of the same rank converts the signed operand to unsigned. -1 becomes 4294967295, which is not less than 1. `-Wsign-compare` catches this.",
    },
    {
      question: "Which of these operations is undefined behaviour in C?",
      choices: [
        "`uint32_t x = UINT32_MAX; x++;`",
        "`int32_t y = INT32_MAX; y++;`",
        "`uint8_t z = 255; z = z + 1;`",
        "`uint16_t w = 0; w--;`",
      ],
      answerIndex: 1,
      explanation:
        "Signed overflow is undefined; the optimizer may assume it never happens. Unsigned arithmetic wraps modulo 2^N, and conversion back to a narrow unsigned type is well defined.",
    },
    {
      question: "`ticks` is a free-running `uint32_t` that wraps. Which timeout check keeps working across the wrap?",
      choices: [
        "`if (ticks >= start + TIMEOUT)`",
        "`if ((uint32_t)(ticks - start) >= TIMEOUT)`",
        "`if ((int32_t)ticks - (int32_t)start > TIMEOUT)`",
        "`if (ticks > TIMEOUT)`",
      ],
      answerIndex: 1,
      explanation:
        "Unsigned subtraction is modular, so `ticks - start` is the elapsed count even after `ticks` passes zero (as long as the interval is shorter than the counter's period).",
    },
    {
      question: "Which type is the best fit for a loop counter that only needs to reach 200, if speed matters on a 32-bit MCU?",
      choices: ["`uint8_t`", "`uint_fast8_t`", "`int8_t`", "`uint_least8_t`"],
      answerIndex: 1,
      explanation:
        "`uint_fast8_t` is the fastest type with at least 8 bits, often a full 32-bit register on ARM, which avoids masking after each increment. `uint8_t` may need extra instructions.",
    },
  ],

  "pointers-and-memory-layout": [
    {
      question: "Where does `static int calib = 42;` (file scope) end up?",
      choices: [
        "`.bss` in RAM only",
        "`.rodata` in flash only",
        "`.data`: initial value stored in flash, copied to RAM at startup",
        "On the stack",
      ],
      answerIndex: 2,
      explanation:
        "Initialized, writable globals go in `.data`. The linker stores the initial image in flash and the startup code copies it into RAM, so it costs both.",
    },
    {
      question: "A 2 KB lookup table never changes at run time. How do you keep it out of RAM?",
      choices: ["Declare it `volatile`", "Declare it `const`", "Declare it `static`", "Allocate it with `malloc`"],
      answerIndex: 1,
      explanation: "`const` data is placed in `.rodata`, which lives in flash and is read in place. `static` alone still puts it in `.data`.",
    },
    {
      question: "On a typical 32-bit ABI, what is `sizeof(struct { uint8_t a; uint32_t b; uint16_t c; })`?",
      choices: ["7", "8", "12", "16"],
      answerIndex: 2,
      explanation:
        "`a` at 0 then 3 bytes padding, `b` at 4, `c` at 8, then 2 bytes tail padding so arrays stay aligned: 12. Reordering to b, c, a gives 8.",
    },
    {
      question: "What is the safest way to put a `uint32_t` into a byte buffer in big-endian order?",
      choices: [
        "`*(uint32_t *)buf = v;`",
        "`memcpy(buf, &v, 4);`",
        "Store each byte with shifts: `buf[0] = v >> 24; …`",
        "Declare the buffer as a packed struct and assign the field",
      ],
      answerIndex: 2,
      explanation:
        "Shifting is independent of host endianness and alignment. The cast may fault or break strict aliasing; `memcpy` copies in host (little-endian) order.",
    },
    {
      question: "What is a real risk of taking `&pkt->value` where `pkt` is a packed struct?",
      choices: [
        "The pointer may be misaligned, and dereferencing it can fault or be undefined behaviour",
        "Packed structs cannot have their members' addresses taken",
        "The struct is copied to the stack",
        "The value is converted to big-endian",
      ],
      answerIndex: 0,
      explanation:
        "Inside a packed struct, `value` may start at an odd address. Code that receives the plain `uint32_t *` assumes alignment and can fault on cores such as Cortex-M0.",
    },
    {
      question: "Your firmware occasionally corrupts a global array after a deep call chain. Which defence fits best?",
      choices: [
        "Make the array `volatile`",
        "Paint the stack, check the high-water mark, and use the MPU or stack-limit registers to trap overflow",
        "Move the array to the heap",
        "Compile with -O0",
      ],
      answerIndex: 1,
      explanation:
        "This is the signature of stack overflow growing into `.bss`. Measure real usage and make overflow fault loudly instead of silently corrupting neighbours.",
    },
  ],
  "cpp-zero-cost-abstractions": [
    {
      question: "Which C++ feature is most commonly disabled in firmware because of its run-time and flash cost?",
      choices: ["constexpr", "Templates", "Exceptions", "enum class"],
      answerIndex: 2,
      explanation: "Exceptions need unwind tables, a runtime and usually heap allocation; -fno-exceptions removes them. constexpr, templates and enum class cost nothing at run time.",
    },
    {
      question: "What does `static_assert(baud_divider(16'000'000, 115'200) == 139);` give you?",
      choices: [
        "A runtime check that resets the MCU on failure",
        "A build error if the compile-time computation doesn't match",
        "A debug log message",
        "Nothing unless assertions are enabled",
      ],
      answerIndex: 1,
      explanation: "static_assert is evaluated by the compiler; configuration mistakes become build failures.",
    },
    {
      question: "A CriticalSection RAII class saves PRIMASK in its constructor. Why restore the saved value in the destructor instead of calling __enable_irq()?",
      choices: [
        "__enable_irq() is slower",
        "If interrupts were already disabled by the caller, blindly enabling them would break the caller's critical section",
        "PRIMASK can't be written",
        "The destructor isn't called on early return",
      ],
      answerIndex: 1,
      explanation: "Restoring the previous state makes nesting safe; RAII guarantees it runs on every exit path, including early returns.",
    },
    {
      question: "`enum class Milliseconds : uint32_t {};` is used as a parameter type. What is the run-time cost compared with a plain uint32_t?",
      choices: ["An extra pointer per value", "None: it has the same representation; the check is compile-time only", "A virtual call", "A heap allocation"],
      answerIndex: 1,
      explanation: "Strong types exist only in the type system and stop unit mix-ups at compile time.",
    },
    {
      question: "Why is std::vector usually avoided in firmware, while std::array is fine?",
      choices: [
        "std::vector is slower to index",
        "std::vector allocates from the heap at run time; std::array has a fixed size known at compile time",
        "std::array is not part of the standard library",
        "std::vector requires exceptions to compile",
      ],
      answerIndex: 1,
      explanation: "Dynamic allocation brings fragmentation and failure modes that firmware avoids; std::array is a zero-overhead fixed buffer.",
    },
  ],
};
