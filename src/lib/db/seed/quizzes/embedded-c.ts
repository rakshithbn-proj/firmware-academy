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
  "compilation-pipeline": [
    {
      question: "A link fails with `undefined reference to 'uart_init'`. Which stage reported it, and what is the usual cause?",
      choices: [
        "The preprocessor: a missing #include",
        "The linker: the object or library that defines uart_init was not linked",
        "The assembler: a Thumb/ARM mismatch",
        "The compiler: uart_init has the wrong type",
      ],
      answerIndex: 1,
      explanation:
        "Undefined references are resolved, or not, at link time. The declaration compiled fine; no object file given to the linker defines the symbol.",
    },
    {
      question: "`arm-none-eabi-size` prints text=40000, data=1200, bss=6000. How much flash and static RAM does the image use?",
      choices: [
        "Flash 40000, RAM 7200",
        "Flash 41200, RAM 7200",
        "Flash 47200, RAM 6000",
        "Flash 40000, RAM 6000",
      ],
      answerIndex: 1,
      explanation:
        "Initialized data is stored in flash and copied to RAM at start-up, so flash = text + data and static RAM = data + bss.",
    },
    {
      question: "What does compiling with -ffunction-sections -fdata-sections and linking with -Wl,--gc-sections achieve?",
      choices: [
        "Faster compilation",
        "Unreferenced functions and variables are discarded, reducing flash use",
        "Every function is placed in RAM",
        "Debug information is removed from the ELF",
      ],
      answerIndex: 1,
      explanation:
        "Each function and variable gets its own section, so the linker can garbage-collect the ones nothing references.",
    },
    {
      question: "Your image places code in flash at 0x08000000 and one section at 0x20000000. What happens with `objcopy -O binary`?",
      choices: [
        "objcopy refuses to run",
        "The .bin is padded across the gap and becomes hundreds of megabytes",
        "The .bin records both addresses in a header",
        "The RAM section is silently dropped and the image is unchanged",
      ],
      answerIndex: 1,
      explanation:
        "A raw binary has no addresses, so objcopy fills the gap between the lowest and highest loaded addresses. Intel HEX or S-records handle sparse images.",
    },
    {
      question: "Why keep the ELF file for every firmware release you ship?",
      choices: [
        "Devices cannot boot without it",
        "It is needed to symbolize crash addresses and debug field units",
        "The bootloader verifies it at every boot",
        "It is smaller than the .bin",
      ],
      answerIndex: 1,
      explanation:
        "The ELF carries the symbols and debug information that map a faulting address back to source. A .bin or .hex does not.",
    },
  ],
  "linker-scripts": [
    {
      question: "For the .data section, what are its VMA and LMA?",
      choices: [
        "VMA in flash, LMA in RAM",
        "VMA in RAM (where code accesses it), LMA in flash (where its initial values are stored)",
        "Both in RAM",
        "Both in flash",
      ],
      answerIndex: 1,
      explanation:
        "Code references .data at its RAM address (VMA). The initial values are stored in flash (LMA), and start-up code copies them across.",
    },
    {
      question: "You link with --gc-sections and the board no longer boots. The vector table section is missing from the image. What was missing from the linker script?",
      choices: [
        "NOLOAD on the vector table section",
        "KEEP() around the vector table input section",
        "An ALIGN(4) before the vector table",
        "AT > FLASH on the vector table section",
      ],
      answerIndex: 1,
      explanation:
        "Nothing in the code references the vector table by name (the hardware does), so garbage collection removes it unless KEEP() protects it.",
    },
    {
      question: "A crash handler writes a fault record into RAM so the application can report it after a watchdog reset. How should that buffer be placed?",
      choices: [
        "In .bss so it starts at zero",
        "In .data so it has an initial value",
        "In a NOLOAD section that start-up code never zeroes, such as .noinit",
        "On the stack of the main task",
      ],
      answerIndex: 2,
      explanation:
        ".bss is zeroed and .data is overwritten at every start-up. A NOLOAD .noinit section keeps its contents across a warm reset.",
    },
    {
      question: "A bootloader occupies the first 32 KB of a 512 KB flash starting at 0x08000000. What should the application's FLASH region be?",
      choices: [
        "ORIGIN = 0x08000000, LENGTH = 512K",
        "ORIGIN = 0x08008000, LENGTH = 480K",
        "ORIGIN = 0x08008000, LENGTH = 512K",
        "ORIGIN = 0x20000000, LENGTH = 480K",
      ],
      answerIndex: 1,
      explanation:
        "0x8000 is 32 KB, so the application starts at 0x08008000 and has 512 - 32 = 480 KB available.",
    },
    {
      question: "Why might a flash-erase routine be placed in a section that runs from RAM?",
      choices: [
        "RAM code is always smaller",
        "Erasing or writing flash can stall instruction fetches from the same bank",
        "Flash code cannot access peripherals",
        "The linker requires all functions with loops to be in RAM",
      ],
      answerIndex: 1,
      explanation:
        "While a flash bank is busy erasing or programming, fetching instructions from it stalls the CPU, so time-sensitive flash routines execute from RAM.",
    },
  ],
  "startup-code": [
    {
      question: "What does a Cortex-M core do in hardware immediately after reset?",
      choices: [
        "Jumps to main()",
        "Loads MSP from vector table word 0 and jumps to the address in word 1 (Reset_Handler)",
        "Copies .data to RAM",
        "Runs SystemInit from ROM",
      ],
      answerIndex: 1,
      explanation:
        "The core fetches the initial stack pointer and the reset vector from the table. Everything else is done by software in Reset_Handler.",
    },
    {
      question: "You define `void USART1_IRQHandlr(void)` (typo) and enable the interrupt. What happens when it fires?",
      choices: [
        "A link error",
        "A compile error",
        "The weak default handler runs, which usually loops forever and looks like a hang",
        "The interrupt is ignored and execution continues normally",
      ],
      answerIndex: 2,
      explanation:
        "The vector table entry is a weak alias to Default_Handler. A misspelled name is just an unrelated function, so the weak default stays in the table.",
    },
    {
      question: "Why must SystemInit not read initialized global variables?",
      choices: [
        "Globals are read-only before main()",
        "It usually runs before the .data copy, so globals do not hold their initial values yet",
        "SystemInit runs in a different address space",
        "Reading globals disables the FPU",
      ],
      answerIndex: 1,
      explanation:
        "In typical start-up code SystemInit runs first, before .data is copied and .bss zeroed, so initialized globals contain whatever RAM held at power-up.",
    },
    {
      question: "A global C++ object's constructor configures a GPIO and it misbehaves. When does that constructor run?",
      choices: [
        "When main() first uses the object",
        "In __libc_init_array, after .data/.bss setup but before main()",
        "Before Reset_Handler",
        "Only if the object is declared static",
      ],
      answerIndex: 1,
      explanation:
        "Global constructors are listed in .init_array and run from __libc_init_array during start-up, often before the clocks your application configures.",
    },
    {
      question: "Before jumping to an application, what must a bootloader set so the application's interrupts use its own vector table?",
      choices: [
        "The PC to 0",
        "SCB->VTOR to the application's vector table address",
        "The PRIMASK register",
        "The flash wait states",
      ],
      answerIndex: 1,
      explanation:
        "VTOR tells the core where the vector table is. The bootloader also loads MSP from the application's word 0 and jumps to its word 1.",
    },
  ],
  "tasks-and-scheduling": [
    {
      question: "A task calls xQueueReceive with a timeout and no data is available. What state is it in while it waits?",
      choices: ["Running", "Ready", "Blocked", "Suspended"],
      answerIndex: 2,
      explanation:
        "A task waiting on a queue, semaphore or delay is Blocked and uses no CPU time until the event or timeout makes it Ready.",
    },
    {
      question: "Why is PendSV configured at the lowest interrupt priority?",
      choices: [
        "So it never runs",
        "So context switches happen only after all other interrupts finish, never interrupting an ISR",
        "Because SysTick requires it",
        "To make context switches faster",
      ],
      answerIndex: 1,
      explanation:
        "A switch requested from any ISR is deferred until no other exception is active, and multiple requests collapse into one switch.",
    },
    {
      question: "How should priorities be assigned to a 1 kHz control task and a slow but safety-relevant logging task?",
      choices: [
        "Logging highest, because it is safety-relevant",
        "Control task highest, because it has the shortest deadline",
        "Equal priorities with time slicing",
        "It does not matter under preemptive scheduling",
      ],
      answerIndex: 1,
      explanation:
        "Assign priorities by deadline (rate-monotonic). Importance is handled by design and monitoring, not by letting a slow task delay a fast one.",
    },
    {
      question: "What is the difference between vTaskDelay(10) and vTaskDelayUntil(&last, 10) in a periodic loop?",
      choices: [
        "No difference",
        "vTaskDelayUntil keeps a fixed period; vTaskDelay waits 10 ticks from now, so the period drifts by the work time",
        "vTaskDelay is more accurate",
        "vTaskDelayUntil busy-waits",
      ],
      answerIndex: 1,
      explanation:
        "vTaskDelayUntil measures from the previous wake time, so the work's duration does not accumulate into the period.",
    },
    {
      question: "uxTaskGetStackHighWaterMark returns a small number for a task. What does it tell you?",
      choices: [
        "The task's priority is too low",
        "The task has come close to using its whole stack and risks overflow",
        "The task uses too much CPU",
        "The heap is fragmented",
      ],
      answerIndex: 1,
      explanation:
        "The high-water mark is the minimum free stack ever observed. A small value means the deepest call path nearly filled the stack.",
    },
  ],
  "queues-and-semaphores": [
    {
      question: "Why is copying data into a FreeRTOS queue safer than sending a pointer to the sender's buffer?",
      choices: [
        "Copies are faster",
        "The sender can reuse its buffer immediately and no memory is shared",
        "Pointers cannot be sent through queues",
        "Queues compress the copied data",
      ],
      answerIndex: 1,
      explanation:
        "Pass-by-copy means sender and receiver never touch the same memory, so there is no ownership question or race.",
    },
    {
      question: "An ISR gives a binary semaphore three times before the waiting task runs. How many times does the task wake?",
      choices: ["Three", "Once", "Zero", "It depends on the tick rate"],
      answerIndex: 1,
      explanation:
        "A binary semaphore holds at most one event. Use a counting semaphore or task notification count when every event must be counted.",
    },
    {
      question: "Why should a mutex, not a binary semaphore, protect a shared I2C bus between tasks?",
      choices: [
        "Mutexes are faster",
        "A mutex has ownership and priority inheritance, which bounds priority inversion",
        "Binary semaphores cannot be taken with a timeout",
        "Mutexes can be used from ISRs",
      ],
      answerIndex: 1,
      explanation:
        "Priority inheritance raises the holder's priority while a higher-priority task waits. Binary semaphores have no owner, so they cannot do this.",
    },
    {
      question: "An ISR and a task both update a 32-bit statistics structure. How should it be protected?",
      choices: [
        "A mutex taken in both",
        "A short critical section (interrupt mask) in the task, with the FromISR variant in the ISR",
        "A counting semaphore",
        "volatile is enough",
      ],
      answerIndex: 1,
      explanation:
        "ISRs cannot block, so they cannot take a mutex. Briefly masking interrupts protects state shared with an ISR.",
    },
    {
      question: "When is a task notification a good replacement for a semaphore?",
      choices: [
        "When several tasks wait for the same event",
        "When exactly one known task is the receiver",
        "When the event carries a 1 KB payload",
        "When the sender does not know which task will handle it",
      ],
      answerIndex: 1,
      explanation:
        "A notification is cheap because it belongs to one task: only that task can wait on it, and the sender needs its handle.",
    },
  ],
  "priority-inversion": [
    {
      question: "What turns ordinary (bounded) priority inversion into unbounded inversion?",
      choices: [
        "A high-priority task waiting for a lock held by a low-priority task",
        "A medium-priority task preempting the low-priority lock holder, so the high-priority task also waits for the medium task",
        "Two tasks with equal priority",
        "Using a queue instead of a mutex",
      ],
      answerIndex: 1,
      explanation:
        "Waiting for the holder's short critical section is bounded. The wait becomes unbounded when unrelated medium-priority work keeps the holder from running.",
    },
    {
      question: "With priority inheritance, what happens when H blocks on a mutex held by L?",
      choices: [
        "L is suspended",
        "L temporarily runs at H's priority until it releases the mutex",
        "H's priority drops to L's",
        "The mutex is forcibly released",
      ],
      answerIndex: 1,
      explanation:
        "L inherits H's priority, so medium tasks cannot preempt it. It finishes the critical section, releases the lock and drops back.",
    },
    {
      question: "What caused the Mars Pathfinder resets in 1997?",
      choices: [
        "A stack overflow in the communications task",
        "Unbounded priority inversion on a mutex created with priority inheritance disabled",
        "A cosmic-ray bit flip",
        "A deadlock between two equal-priority tasks",
      ],
      answerIndex: 1,
      explanation:
        "Medium-priority tasks preempted a low-priority task holding a lock that a high-priority task needed. Enabling priority inheritance fixed it.",
    },
    {
      question: "Task A takes spi_lock then flash_lock; task B takes flash_lock then spi_lock. What is the simplest fix for the deadlock risk?",
      choices: [
        "Raise A's priority",
        "Make both tasks take the locks in the same order",
        "Replace the mutexes with binary semaphores",
        "Increase the tick rate",
      ],
      answerIndex: 1,
      explanation:
        "A consistent lock order makes the circular wait impossible, and circular wait is one of the four conditions every deadlock needs.",
    },
    {
      question: "What does the priority ceiling protocol do?",
      choices: [
        "Caps the number of tasks that can use a mutex",
        "Runs any task holding the mutex at the priority of the highest task that ever uses it",
        "Raises the priority of the waiting task",
        "Limits how long a mutex can be held",
      ],
      answerIndex: 1,
      explanation:
        "Each mutex has a ceiling. Holding it raises the holder to the ceiling immediately, which prevents chained blocking and deadlock among ceiling mutexes.",
    },
  ],
  "state-machines": [
    {
      question: "What problem does an explicit state machine solve compared with several boolean flags?",
      choices: [
        "It makes code run faster",
        "It removes impossible flag combinations by making the current mode a single explicit state",
        "It removes the need for interrupts",
        "It uses less RAM in every case",
      ],
      answerIndex: 1,
      explanation:
        "N booleans allow 2^N combinations, many of them meaningless. One state variable allows only the states you designed.",
    },
    {
      question: "In a table-driven FSM, what is a guard?",
      choices: [
        "A watchdog timer",
        "An extra condition that must be true for a transition to fire",
        "An action run on every event",
        "A state that cannot be left",
      ],
      answerIndex: 1,
      explanation:
        "A guard adds a condition to a transition without adding a state. Use guards sparingly: many guards reading globals bring back the flag problem.",
    },
    {
      question: "Why should the state machine receive events from a queue instead of polling hardware itself?",
      choices: [
        "Queues use less flash",
        "It can then be unit-tested on a PC by feeding it events, independent of the hardware",
        "Polling is not allowed in C",
        "Queues make transitions faster",
      ],
      answerIndex: 1,
      explanation:
        "A machine that only reacts to events has no hardware dependency, so every transition can be tested by injecting events.",
    },
    {
      question: "The OVER_TEMP event must shut the charger down from PRECHARGE, CC and CV. What does a hierarchical state machine offer?",
      choices: [
        "Nothing; flat machines handle it equally well",
        "A parent CHARGING state that handles OVER_TEMP once for all its substates",
        "Faster event dispatch",
        "Automatic code generation",
      ],
      answerIndex: 1,
      explanation:
        "Substates inherit the parent's transitions, so shared behaviour is written once instead of once per state.",
    },
    {
      question: "What do entry and exit actions guarantee in a hierarchical state machine?",
      choices: [
        "That a state is entered only once",
        "That setup and cleanup run on every path into or out of a state, so cleanup cannot be forgotten on one exit path",
        "That events are processed in order",
        "That actions run in interrupt context",
      ],
      answerIndex: 1,
      explanation:
        "Leaving CHARGING by any transition runs its exit action (charger off), so no exit path can skip it.",
    },
  ],
  "event-driven-architecture": [
    {
      question: "What is the main weakness of a super-loop as features are added?",
      choices: [
        "It needs a large RTOS",
        "Every job waits for the slowest job in the loop, so latency grows",
        "It cannot use interrupts",
        "It requires dynamic memory",
      ],
      answerIndex: 1,
      explanation:
        "In a super-loop, one long job delays every other job. Each new feature adds to the worst-case latency of all the others.",
    },
    {
      question: "Why does an active object need no mutex around its own state?",
      choices: [
        "It runs with interrupts disabled",
        "It owns its state and handles one event at a time, run-to-completion",
        "Its state is stored in flash",
        "The RTOS locks it automatically",
      ],
      answerIndex: 1,
      explanation:
        "Only the active object's own thread touches its data, one event at a time, so there is nothing to race with.",
    },
    {
      question: "An event handler needs a 100 ms bus transaction. What should it do?",
      choices: [
        "Block in the handler until the transaction completes",
        "Start the transaction, return, and handle a completion event later",
        "Disable interrupts for 100 ms",
        "Raise its own priority",
      ],
      answerIndex: 1,
      explanation:
        "Blocking inside a handler stalls every queued event behind it. Asynchronous start plus completion event keeps the object responsive.",
    },
    {
      question: "What is the main benefit of publish-subscribe over point-to-point events?",
      choices: [
        "Lower RAM use",
        "Producers do not know their consumers, so new consumers can be added without changing producers",
        "Events are delivered faster",
        "Events never get lost",
      ],
      answerIndex: 1,
      explanation:
        "With publish-subscribe the producer only publishes a signal. Adding a telemetry subscriber needs no change to the sensor code.",
    },
    {
      question: "Which is a sign of a good hardware abstraction layer?",
      choices: [
        "It mirrors every register in a function",
        "It expresses intent, can be asynchronous, and has a fake implementation for PC tests",
        "It wraps the vendor HAL in another layer",
        "It is only used by the main task",
      ],
      answerIndex: 1,
      explanation:
        "A thin, intent-level interface with a fake implementation lets most of the firmware be built and tested off-target.",
    },
  ],
  "cpp-without-heap-or-exceptions": [
    {
      question: "Why do many firmware projects compile C++ with -fno-exceptions?",
      choices: [
        "Exceptions are not part of standard C++",
        "Unwind tables and runtime cost flash, and throw timing depends on stack depth, which is hard to bound",
        "Exceptions only work with an RTOS",
        "They make virtual functions slower",
      ],
      answerIndex: 1,
      explanation:
        "Exception support often adds 10–30 KB of flash, and the time a throw takes is hard to bound, which conflicts with real-time requirements.",
    },
    {
      question: "With -fno-rtti, which feature stops working?",
      choices: ["Virtual functions", "dynamic_cast and typeid", "Templates", "constexpr"],
      answerIndex: 1,
      explanation: "RTTI provides dynamic_cast and typeid. Virtual dispatch uses vtables and works without RTTI.",
    },
    {
      question: "What is the main risk of using the heap in long-running firmware?",
      choices: [
        "It uses too much stack",
        "Fragmentation can make an allocation fail after days or weeks, and allocation time is unpredictable",
        "The heap is read-only",
        "malloc cannot be called from C++",
      ],
      answerIndex: 1,
      explanation:
        "Repeated allocation and release fragment the heap, so a request can fail long after deployment. Static allocation and pools avoid this.",
    },
    {
      question: "Why does a fixed-size object pool avoid fragmentation?",
      choices: [
        "It allocates from the stack",
        "Every slot has the same size, so any free slot fits any request, and allocation is O(1)",
        "It compacts memory periodically",
        "It uses the heap with a larger block size",
      ],
      answerIndex: 1,
      explanation:
        "With identical slots there is no leftover gap that is too small. A free list gives constant-time allocation and release.",
    },
    {
      question: "What does marking a function [[nodiscard]] achieve when it returns std::expected<T, Error>?",
      choices: [
        "The function can no longer fail",
        "The compiler warns if a caller ignores the result, so errors are harder to drop silently",
        "The result is allocated on the heap",
        "Exceptions are re-enabled for that function",
      ],
      answerIndex: 1,
      explanation:
        "Without exceptions, errors travel in return values. [[nodiscard]] makes ignoring them a compiler warning.",
    },
  ],
  "cpp-type-safe-registers": [
    {
      question: "In `template <std::uintptr_t Address> struct Reg`, why is the address a template parameter?",
      choices: [
        "So the register can be moved at run time",
        "So no object or pointer is stored and each access compiles to a load or store at a constant address",
        "Because C++ forbids pointer constants",
        "To allocate the register on the heap",
      ],
      answerIndex: 1,
      explanation: "The address is known at compile time, so the abstraction disappears after inlining.",
    },
    {
      question: "How does the typed-field approach stop `RCC_CFGR_SW::write(5)`?",
      choices: [
        "A run-time range check",
        "The field accepts only its enum type, and no ClockSource has the value 5",
        "The register is read-only",
        "The linker rejects it",
      ],
      answerIndex: 1,
      explanation: "The enum class makes illegal values unrepresentable, so passing an int fails to compile.",
    },
    {
      question: "Why combine several field writes to one register into a single access?",
      choices: [
        "To use more flash",
        "Separate read-modify-writes are slower and can enable a peripheral before its mode is configured",
        "Because fields cannot be written separately",
        "To avoid using volatile",
      ],
      answerIndex: 1,
      explanation:
        "One combined write is faster and applies the whole configuration at once, avoiding intermediate states the hardware might act on.",
    },
    {
      question: "How should you check the claim that the abstraction costs nothing?",
      choices: [
        "Trust the library documentation",
        "Compare the generated assembly against hand-written C with the real optimization flags",
        "Measure flash size at -O0",
        "Count lines of source code",
      ],
      answerIndex: 1,
      explanation:
        "With optimization on, each access should inline to a single ldr/str. Comparing assembly (for example on Compiler Explorer) proves it.",
    },
    {
      question: "Where should a typed register map for a whole chip come from?",
      choices: [
        "Typed in by hand from the datasheet",
        "Generated from the vendor's SVD file",
        "Copied from another chip family",
        "Read from the chip at run time",
      ],
      answerIndex: 1,
      explanation: "The SVD describes every register and field. Generating code from it avoids transcription errors.",
    },
  ],
  "swd-and-gdb": [
    {
      question: "Why must breakpoints in code that runs from internal flash be hardware breakpoints?",
      choices: [
        "Flash code runs faster",
        "Software breakpoints patch the instruction with BKPT, which cannot be done in flash",
        "Hardware breakpoints are unlimited",
        "GDB cannot read flash",
      ],
      answerIndex: 1,
      explanation:
        "A software breakpoint rewrites the instruction in memory. Flash cannot be rewritten that way, so the FPB unit's comparators are used.",
    },
    {
      question: "A global changes value unexpectedly. What is the fastest way to find the code that writes it?",
      choices: [
        "Add printf calls everywhere",
        "Set a write watchpoint on it and run until the core halts on the writing instruction",
        "Single-step the whole program",
        "Increase the stack size",
      ],
      answerIndex: 1,
      explanation:
        "A DWT watchpoint halts on the exact instruction that writes the address, even a stray pointer in another module.",
    },
    {
      question: "A watchpoint never triggers, but the buffer is clearly being overwritten. What is a likely explanation?",
      choices: [
        "The watchpoint is on the wrong core register",
        "The writes come from DMA, which the watchpoint unit does not see",
        "Watchpoints only work in flash",
        "GDB was built without debug info",
      ],
      answerIndex: 1,
      explanation: "DWT watchpoints compare CPU accesses. DMA writes bypass them.",
    },
    {
      question: "Why can a conditional breakpoint on a hot line make the target dramatically slower?",
      choices: [
        "The condition is compiled into the firmware",
        "Each hit halts the core and GDB evaluates the condition over USB before resuming",
        "Conditional breakpoints disable interrupts",
        "The probe reflashes the chip each time",
      ],
      answerIndex: 1,
      explanation:
        "The hardware stops on every pass. Putting the condition in code with __BKPT avoids the round trip.",
    },
    {
      question: "Why can an auto-refreshing register view change the behaviour you are debugging?",
      choices: [
        "It writes random values",
        "Reading some registers has side effects, such as popping a UART FIFO or clearing status flags",
        "It halts the core on every refresh",
        "It changes the clock speed",
      ],
      answerIndex: 1,
      explanation: "Registers with read side effects should not be refreshed automatically by the debugger.",
    },
  ],
  "hardfault-analysis": [
    {
      question: "CFSR shows PRECISERR and BFARVALID, and BFAR is 0x00000008. What is the most likely cause?",
      choices: [
        "A stack overflow",
        "Reading a field at offset 8 through a NULL pointer",
        "Executing in ARM state",
        "Dividing by zero",
      ],
      answerIndex: 1,
      explanation:
        "A precise bus fault at a tiny address almost always means a struct accessed through a NULL pointer, at the field's offset.",
    },
    {
      question: "Why does an IMPRECISERR bus fault point a few instructions past the real culprit?",
      choices: [
        "The PC register is not saved",
        "A buffered write completed later, after execution had moved on",
        "The debugger rounds addresses",
        "Imprecise faults are caused by interrupts",
      ],
      answerIndex: 1,
      explanation:
        "The write buffer lets execution continue before the store finishes. Disabling write buffering while debugging makes such faults precise.",
    },
    {
      question: "The fault status shows MMFSR MSTKERR (or BFSR STKERR). What does that usually mean?",
      choices: [
        "A divide by zero with trapping enabled",
        "The fault happened while the hardware was stacking the exception frame: the stack pointer was already outside valid memory, usually a stack overflow",
        "The MPU blocked an instruction fetch",
        "An unaligned access in a task",
      ],
      answerIndex: 1,
      explanation: "Stacking errors mean the exception entry itself could not push the frame. The stacked registers may be missing or wrong, so look at the stack pointer and the stack limits first.",
    },
    {
      question: "UFSR reports INVSTATE. What usually caused it?",
      choices: [
        "A misaligned load",
        "A branch to an address with bit 0 clear, such as a corrupted function pointer",
        "An MPU violation",
        "A full write buffer",
      ],
      answerIndex: 1,
      explanation:
        "Cortex-M only runs Thumb code. Branching to an even address attempts ARM state and raises INVSTATE.",
    },
    {
      question: "What should a production HardFault handler do?",
      choices: [
        "Loop forever so the device can be inspected",
        "Save PC, LR and the fault registers to no-init RAM or flash, reset, and report them on the next boot",
        "Print the stack with printf",
        "Restart the faulting task",
      ],
      answerIndex: 1,
      explanation:
        "The system state is unreliable, so the handler records minimal context, resets to restore service, and reports after a clean boot.",
    },
  ],
  "bootloaders-and-ota": [
    {
      question: "Why download the new image into the inactive slot while the application keeps running?",
      choices: [
        "It is faster",
        "An interrupted download leaves the running image untouched, so the device stays usable",
        "Bootloaders cannot receive data",
        "It saves flash",
      ],
      answerIndex: 1,
      explanation: "Nothing that boots is modified during the download, so a power loss there harms nothing.",
    },
    {
      question: "What does a signature check add over a SHA-256 hash check?",
      choices: [
        "Faster verification",
        "Proof that the image came from you, not just that it is uncorrupted",
        "Compression",
        "Rollback support",
      ],
      answerIndex: 1,
      explanation:
        "Anyone can compute a matching hash for their own image. Only the holder of the private key can produce a valid signature.",
    },
    {
      question: "A new image installs and passes the signature check but crashes in its network stack. What prevents a brick?",
      choices: [
        "The signature check",
        "Trial boot: the image is not confirmed, so after the reset the bootloader reverts to the previous image",
        "A larger flash",
        "Disabling the watchdog",
      ],
      answerIndex: 1,
      explanation:
        "Only an image that passes its self-checks confirms itself. A reset before confirmation triggers rollback.",
    },
    {
      question: "What is anti-rollback protection for?",
      choices: [
        "Preventing the device from reverting after a failed update",
        "Stopping an attacker from installing an older, validly signed image with a known vulnerability",
        "Reducing flash wear",
        "Speeding up the swap",
      ],
      answerIndex: 1,
      explanation:
        "A security version in the signed header is compared with a monotonic counter in the device, so old versions are refused.",
    },
    {
      question: "Which step is commonly forgotten when jumping from a bootloader to an application?",
      choices: [
        "Calling main() directly",
        "Disabling and clearing pending interrupts, stopping SysTick and DMA, and setting VTOR",
        "Erasing the bootloader",
        "Enabling the MPU",
      ],
      answerIndex: 1,
      explanation:
        "Leftover interrupts, timers or DMA from the bootloader fire or write into the application before it is ready.",
    },
  ],
  "low-power-design": [
    {
      question: "A device is awake 5 ms at 4 mA and asleep 995 ms at 2 µA, once per second. What is its average current?",
      choices: ["About 2 µA", "About 22 µA", "About 200 µA", "About 4 mA"],
      answerIndex: 1,
      explanation: "(4000 µA × 5 ms + 2 µA × 995 ms) / 1000 ms ≈ 20 + 2 = 22 µA.",
    },
    {
      question: "What is lost when an STM32 enters Standby mode?",
      choices: [
        "Nothing; execution continues after WFI",
        "RAM and register contents, except the backup domain; wake-up behaves like a reset",
        "Only the PLL configuration",
        "Only the GPIO configuration",
      ],
      answerIndex: 1,
      explanation:
        "Standby powers down almost everything. State that must survive goes in backup registers, backup SRAM or flash.",
    },
    {
      question: "Why does an RTOS need tickless idle to benefit from Stop mode?",
      choices: [
        "Stop mode requires an RTOS",
        "A periodic tick would wake the CPU every millisecond, so it never stays in Stop long enough",
        "Tickless idle increases the clock speed",
        "Stop mode disables all timers permanently",
      ],
      answerIndex: 1,
      explanation:
        "Tickless idle stops the tick while all tasks are blocked and wakes with a low-power timer at the next timeout.",
    },
    {
      question: "A board sleeps at 340 µA instead of the 2 µA in the datasheet. Which cause is most likely?",
      choices: [
        "The CPU core is too fast",
        "A board-level leak such as a pull-up held low by a load, a floating input or a peripheral left on",
        "The flash is too large",
        "Interrupts are disabled",
      ],
      answerIndex: 1,
      explanation:
        "A 10 kΩ pull-up fighting a low line alone draws 330 µA at 3.3 V. Excess sleep current is almost always board or configuration.",
    },
    {
      question: "Why measure sleep current with the debug probe disconnected?",
      choices: [
        "The probe adds noise to the ADC",
        "An attached debugger keeps the debug domain powered and can prevent deep sleep",
        "The probe discharges the battery",
        "Measurements are only valid at night",
      ],
      answerIndex: 1,
      explanation: "Debug connections commonly raise sleep current or block low-power modes entirely.",
    },
  ],
  "testing-firmware": [
    {
      question: "Why should time be passed into logic as a parameter (now_ms) rather than read inside it?",
      choices: [
        "It is faster on the target",
        "Tests can then feed any time, including values around tick-counter wraparound",
        "The HAL forbids reading time",
        "It saves RAM",
      ],
      answerIndex: 1,
      explanation: "Time as an input makes timeouts and wraparound trivially testable on the host.",
    },
    {
      question: "How can a driver's register configuration be tested on a PC?",
      choices: [
        "It cannot; drivers only run on target",
        "Point the peripheral struct at a RAM instance in the test build and assert on the values written",
        "Use a logic analyzer in CI",
        "Compile it with -O0",
      ],
      answerIndex: 1,
      explanation:
        "Redefining USART1 as a static struct lets the driver run unchanged while the test inspects what it wrote.",
    },
    {
      question: "Why run host unit tests with AddressSanitizer and UndefinedBehaviorSanitizer?",
      choices: [
        "They make tests faster",
        "They catch buffer overruns, use-after-free and signed overflow that would silently corrupt memory on target",
        "They are required to cross-compile",
        "They reduce flash size",
      ],
      answerIndex: 1,
      explanation:
        "Microcontrollers rarely detect memory errors. The sanitizers turn them into immediate, located test failures.",
    },
    {
      question: "What is a common reason to prefer fakes over strict mocks for most logic tests?",
      choices: [
        "Fakes cannot fail",
        "Tests that assert on outcomes survive refactoring better than tests that assert on exact call sequences",
        "Mocks are not available for C",
        "Fakes run on the target",
      ],
      answerIndex: 1,
      explanation:
        "Strict call-sequence expectations break when the implementation changes even if the behaviour is still correct.",
    },
    {
      question: "What do hardware-in-the-loop tests cover that host tests cannot?",
      choices: [
        "Parser edge cases",
        "Real timing, interrupts, DMA and peripherals driven by a rig that controls the device's inputs",
        "State machine transitions",
        "Fixed-point arithmetic",
      ],
      answerIndex: 1,
      explanation:
        "Host tests cover logic. HIL rigs exercise the real hardware behaviour, including power cuts and bus traffic.",
    },
  ],

  "memory-model-and-atomics": [
    {
      question: "Four threads each run `vcount++` one million times on a `volatile unsigned vcount`. The final value is about 2,000,000. Why?",
      choices: [
        "`volatile` makes each increment atomic, so the cache must be flushing values",
        "`volatile` keeps every load and store, but `++` is still a separate load, add and store, so concurrent increments overwrite each other",
        "The compiler removed half the increments because the loop has no side effects",
        "Unsigned overflow wrapped the counter",
      ],
      answerIndex: 1,
      explanation:
        "`volatile` constrains the compiler only. Two threads can load the same value, both add one and both store it, losing an increment. The program also has a data race, which is undefined behaviour. `atomic_fetch_add` makes the read-modify-write indivisible.",
    },
    {
      question: "A producer writes `payload` then sets `ready` with `memory_order_relaxed`; the consumer spins on `ready` (acquire) and reads `payload`. On a Cortex-A53 it occasionally reads stale data. What is the minimal fix?",
      choices: [
        "Make `payload` volatile",
        "Make the store to `ready` a release store, so the payload write happens-before the consumer's acquire",
        "Make both accesses `seq_cst` and add a `DSB` after each",
        "Insert a short delay before setting `ready`",
      ],
      answerIndex: 1,
      explanation:
        "Acquire on the consumer only helps if it pairs with a release on the producer. Release on `ready` forbids the payload store from becoming visible after the flag. On AArch64 that is a single `STLR`. seq_cst also works but is stronger than needed.",
    },
    {
      question: "Two threads run `x = 1; r1 = y;` and `y = 1; r2 = x;` using acquire loads and release stores. Which outcome is allowed by the C11 model and observed on real x86 and Arm hardware?",
      choices: [
        "Only r1 == 1 && r2 == 1",
        "r1 == 0 && r2 == 0, because a later load may be satisfied before an earlier store to a different location is visible; only seq_cst forbids it",
        "None: release stores are always globally visible before the next instruction",
        "r1 == 0 && r2 == 0 is possible on Arm but never on x86",
      ],
      answerIndex: 1,
      explanation:
        "This is the store-buffering litmus test. Acquire/release does not order a store before a later load to a different address. Even x86 allows it through its store buffer. seq_cst puts all four operations in one total order, which rules out both reading 0.",
    },
    {
      question: "Compiled for `-march=armv8-a`, `atomic_fetch_add(&c, 1)` becomes an `LDXR/ADD/STXR/CBNZ` loop. With `-march=armv8.1-a` it becomes one instruction. Which, and why does it matter?",
      choices: [
        "`LDAR`, because acquire loads are faster",
        "`LDADD` (Large System Extensions): the add is performed atomically in one instruction, with no retry loop, which scales better under contention",
        "`DMB ISH`, because a barrier makes the add atomic",
        "`SWP`, because swap is the only atomic in Armv8.1",
      ],
      answerIndex: 1,
      explanation:
        "LSE added LDADD, CAS, SWP and others. An exclusive-monitor loop can retry many times when many cores contend for a line. A single LSE instruction can be executed near the cache or interconnect.",
    },
    {
      question: "Which use of `volatile` is correct?",
      choices: [
        "Sharing a work queue between two POSIX threads",
        "Declaring a memory-mapped peripheral status register so every read reaches the device",
        "Making a 64-bit counter safe to increment from an ISR on a 32-bit MCU",
        "Ordering a descriptor write before a DMA doorbell write on a multicore SoC",
      ],
      answerIndex: 1,
      explanation:
        "`volatile` guarantees each access is performed, which is what MMIO needs. It provides no atomicity (the 64-bit counter can tear) and no CPU-level ordering. A descriptor-then-doorbell sequence also needs a barrier, such as `wmb()` or the one built into `writel()`.",
    },
    {
      question: "In the Linux kernel, a lockless reader checks a flag written by another CPU. Why use `READ_ONCE(flag)` rather than a plain read?",
      choices: [
        "It makes the read atomic with respect to interrupts on all architectures",
        "It stops the compiler from tearing, fusing, re-reading or hoisting the load out of a loop; any ordering against other data still needs acquire/release or barriers",
        "It inserts a full memory barrier",
        "It disables preemption around the read",
      ],
      answerIndex: 1,
      explanation:
        "`READ_ONCE`/`WRITE_ONCE` are the kernel's compiler-level tool. For ordering against other memory, use `smp_load_acquire`/`smp_store_release` or explicit `smp_*` barriers. See `Documentation/memory-barriers.txt`.",
    },
  ],

  "lock-free-programming": [
    {
      question: "In an SPSC ring, why does the producer store `head` with `memory_order_release` after writing the slot?",
      choices: [
        "To make the store to `head` atomic",
        "So the slot contents are visible to the consumer before it can observe the new `head`",
        "To stop the consumer from being preempted",
        "Release is not needed: one writer per index makes the code race-free",
      ],
      answerIndex: 1,
      explanation:
        "One writer per index removes the need for CAS, not the need for ordering. The release (paired with the consumer's acquire load of `head`) publishes the slot write. With relaxed, ThreadSanitizer reports a race on the slot, and weakly ordered CPUs can expose an unwritten slot.",
    },
    {
      question: "Why must the consumer store `tail` with release after reading a slot?",
      choices: [
        "So the producer cannot reuse the slot until the consumer's read of it has completed",
        "Because `tail` is shared by both threads, so the store must be seq_cst",
        "To flush the slot from the consumer's cache",
        "It need not: the consumer only reads",
      ],
      answerIndex: 0,
      explanation:
        "Without release, the `tail` update could become visible before the slot load completes, and the producer could overwrite data still being read. Reads need ordering too.",
    },
    {
      question: "A lock-free stack pop reads `top = A` and `next = A->next = B`. Meanwhile another thread pops A and B, frees B, and pushes A back. The CAS from A to B succeeds. What is this, and which defence works?",
      choices: [
        "A torn read; use volatile",
        "The ABA problem; use a version counter with the pointer (double-width CAS) or safe reclamation such as hazard pointers, epochs or RCU",
        "Priority inversion; use priority inheritance",
        "A spurious CAS failure; switch to `compare_exchange_strong`",
      ],
      answerIndex: 1,
      explanation:
        "CAS compares values, not history. A tag or counter makes 'A again' distinguishable from 'A originally'. Safe reclamation ensures A's memory isn't reused while someone holds a reference.",
    },
    {
      question: "When is `atomic_compare_exchange_weak` preferable to `_strong`?",
      choices: [
        "Never; weak may give the wrong answer",
        "Inside a retry loop, because weak may fail spuriously (lost LL/SC reservation) and so avoids an inner loop on LL/SC machines",
        "Only on x86",
        "When the expected value is a pointer",
      ],
      answerIndex: 1,
      explanation:
        "On LL/SC architectures, strong CAS needs its own loop to hide spurious failures. In an algorithm that already loops, weak is cheaper. On LSE or x86, both compile to one instruction.",
    },
    {
      question: "Which progress guarantee does an SPSC ring with one writer per index provide?",
      choices: [
        "Blocking",
        "Obstruction-free only",
        "Wait-free: each push or pop completes in a bounded number of steps regardless of the other thread",
        "None: it can livelock",
      ],
      answerIndex: 2,
      explanation:
        "There is no retry loop. Each operation does a fixed number of loads and stores and returns full/empty if it cannot proceed. That is why it suits ISRs.",
    },
    {
      question: "Profiling shows an SPSC ring between two cores is slow. `head` and `tail` sit next to each other in the struct. What is the likely cause and fix?",
      choices: [
        "The ring is too small; double it",
        "False sharing: both indices share a cache line that bounces between cores on every push and pop; align each to its own cache line",
        "Acquire loads are slow on Arm; use relaxed",
        "The modulo operation; use a lookup table",
      ],
      answerIndex: 1,
      explanation:
        "Each core writes its own index, but coherence works on whole lines, so the line ping-pongs. `_Alignas(64)` (or the platform's line size) on each index removes the contention.",
    },
  ],

  "ub-aliasing-lifetime": [
    {
      question: "`int will_overflow(int x) { return x + 1 < x; }` compiles to `return 0` at -O2. Why is this a legal translation?",
      choices: [
        "GCC has a bug in its overflow handling",
        "Signed overflow is undefined, so in any valid execution `x + 1` does not overflow and the comparison is always false",
        "On x86 the add instruction saturates",
        "`int` is promoted to `long`, so it cannot overflow",
      ],
      answerIndex: 1,
      explanation:
        "The optimiser may assume UB never happens. Test before the operation (`x == INT_MAX`), use `__builtin_add_overflow`, or use unsigned arithmetic, which is defined to wrap.",
    },
    {
      question: "A function reads `d->irq` and only then checks `if (d == NULL) return -1;`. At -O2 the check disappears. What should you change?",
      choices: [
        "Mark `d` volatile",
        "Move the NULL check before the dereference; the earlier dereference lets the compiler infer `d != NULL`",
        "Compile with -O0",
        "Cast `d` to `uintptr_t` before checking",
      ],
      answerIndex: 1,
      explanation:
        "Dereferencing NULL is UB, so after `d->irq` the compiler concludes `d` is non-null and deletes the check. The kernel adds `-fno-delete-null-pointer-checks` as a safety net, but correct code checks first.",
    },
    {
      question: "Which is the well-defined way in C to get the bit pattern of a `float` as a `uint32_t`?",
      choices: [
        "`*(uint32_t *)&f`",
        "`memcpy(&u, &f, sizeof u)`, which compilers lower to a single register move",
        "`(uint32_t)f`",
        "`reinterpret_cast` is the only way, so it needs C++",
      ],
      answerIndex: 1,
      explanation:
        "Accessing a float object through a `uint32_t` lvalue violates the effective-type (strict-aliasing) rule. `memcpy` copies the representation and costs nothing after optimisation. In C++20 use `std::bit_cast`. `(uint32_t)f` converts the value, not the bits.",
    },
    {
      question: "`alias(int *i, float *f)` stores 1 through `i`, 0.0f through `f`, then returns `*i`. Called with both pointing at the same storage, it returns 0 at -O0 and 1 at -O2. Which rule explains the difference?",
      choices: [
        "Unspecified evaluation order",
        "Strict aliasing: the compiler assumes an `int *` and a `float *` never refer to the same object, so it returns the constant it just stored",
        "Implementation-defined float layout",
        "Integer promotion",
      ],
      answerIndex: 1,
      explanation:
        "Under C11 §6.5¶7 an object may not be accessed through an incompatible lvalue type. The optimiser uses this to avoid reloading `*i`. Character types are the exception.",
    },
    {
      question: "Which of these is implementation-defined rather than undefined?",
      choices: [
        "Shifting a 32-bit value left by 32",
        "Whether plain `char` is signed",
        "Reading an uninitialised automatic variable used as an index",
        "Accessing an array one past its end",
      ],
      answerIndex: 1,
      explanation:
        "Implementation-defined behaviour is documented and stable for a compiler and target, for example `char` signedness (signed on x86, unsigned by default on Arm Linux ABIs). The others are undefined.",
    },
    {
      question: "An ISR writes received bytes through a pointer set by `start_rx(buf)`, where `buf` was a local array in a function that has since returned. Which tool will flag this on a host build of the logic?",
      choices: [
        "UBSan's signed-overflow check",
        "AddressSanitizer (stack-use-after-return or stack-use-after-scope)",
        "`-Wconversion`",
        "Valgrind's cachegrind",
      ],
      answerIndex: 1,
      explanation:
        "The array's lifetime ended when the function returned, so later writes are use-after-lifetime UB that corrupt whatever reuses the stack. ASan poisons out-of-scope stack memory. On target, keep DMA and ISR buffers static.",
    },
  ],

  "cpp-object-model": [
    {
      question: "On a 64-bit target, `struct Sensor { virtual int32_t read() = 0; virtual ~Sensor(); uint8_t id; };` has what size, and why?",
      choices: [
        "1 byte: only `id` is data",
        "16 bytes: an 8-byte vptr at offset 0, `id` at 8, padded to 8-byte alignment",
        "24 bytes: a vptr per virtual function",
        "It depends on how many derived classes exist",
      ],
      answerIndex: 1,
      explanation:
        "Each polymorphic object holds one vptr, regardless of how many virtual functions it has. The vtable itself is per class, in read-only memory. Alignment pads the object to 16 bytes.",
    },
    {
      question: "AArch64 code for `s.read()` on a `Sensor &` is `ldr x8,[x0]; ldr x1,[x8,#16]; br x1`. What does each instruction do?",
      choices: [
        "Load the object, load `id`, branch to `read`",
        "Load the vptr from the object, load the function pointer from the vtable slot, branch indirectly to it",
        "Load the RTTI record, compare type names, branch",
        "Load the stack pointer, save the link register, call",
      ],
      answerIndex: 1,
      explanation:
        "A virtual call is two dependent loads and an indirect branch. The slot offset is fixed at compile time: here slot 2, after the two destructor entries the Itanium ABI places first.",
    },
    {
      question: "What is the main performance cost of a virtual call on a modern core, beyond the two loads?",
      choices: [
        "It always flushes the pipeline",
        "It prevents inlining and the optimisations that follow from it, unless the compiler can devirtualise (for example with `final` or LTO)",
        "It disables the branch predictor",
        "It requires a system call",
      ],
      answerIndex: 1,
      explanation:
        "Indirect branches are usually predicted well. The larger loss is that constant propagation and inlining stop at the call. `final` lets the compiler resolve the target, as the inlined `poll_final` shows.",
    },
    {
      question: "Why should a move constructor be marked `noexcept`?",
      choices: [
        "It is required for the code to compile",
        "Standard containers such as `std::vector` use the move only if it cannot throw; otherwise they copy during reallocation to keep the strong exception guarantee",
        "It makes the move atomic",
        "It disables RTTI for the class",
      ],
      answerIndex: 1,
      explanation:
        "`std::move_if_noexcept` falls back to copying when a move might throw. For move-only types without noexcept, some operations fail to compile or become slower.",
    },
    {
      question: "A `Frame` class holds `std::unique_ptr<uint8_t[]>` and writes no destructor, copy or move operations. Which statement is true?",
      choices: [
        "It leaks memory because there is no destructor",
        "It follows the rule of zero: it is automatically move-only and frees its buffer, because unique_ptr provides exactly those semantics",
        "Copying it performs a deep copy",
        "It must also declare a virtual destructor",
      ],
      answerIndex: 1,
      explanation:
        "Members' special functions compose. unique_ptr is non-copyable and movable, so `Frame` is too, and the implicit destructor destroys the unique_ptr. Code you didn't write can't be wrong.",
    },
    {
      question: "Adding a virtual `dump()` to an on-flash image header struct makes the boot ROM reject every image. What is the cause and the guard?",
      choices: [
        "The vtable is placed in flash; add `__attribute__((section))`",
        "A vptr is inserted at offset 0, shifting every field; keep shared structs standard-layout and `static_assert(std::is_standard_layout_v<T>)` plus their size",
        "RTTI adds a type name to the header; compile with -fno-rtti",
        "Virtual functions are not allowed in structs",
      ],
      answerIndex: 1,
      explanation:
        "Polymorphic classes are not layout-compatible with C structs. Wire formats and hardware-shared structs must stay trivially copyable and standard-layout, and static assertions catch accidental changes at compile time.",
    },
  ],
};
