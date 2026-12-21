import type { SeedTrack } from "./types";

export const embeddedC: SeedTrack = {
  slug: "embedded-c",
  title: "Advanced Embedded C/C++",
  description: "C and C++ for bare metal and RTOS firmware: language traps, the toolchain, concurrency, design, debugging and shipping.",
  icon: "code",
  modules: [
    {
      slug: "c-for-the-metal",
      title: "C for the Metal",
      summary: "Language features that matter when C talks directly to hardware.",
      lessons: [
        {
          slug: "volatile-and-mmio",
          title: "volatile and Memory-Mapped I/O",
          summary: "Why hardware registers need volatile, and what volatile does not guarantee.",
          objectives: [
            "Explain how compiler optimizations break naive register polling",
            "Declare register access through volatile-qualified pointers and structs",
            "Distinguish volatile from atomicity and memory barriers",
          ],
          estMinutes: 15,
        },
        {
          slug: "bit-manipulation",
          title: "Bit Manipulation for Registers",
          summary: "Set, clear, toggle and test bits and fields safely.",
          objectives: [
            "Use mask-and-shift idioms for single bits and multi-bit fields",
            "Recognize read-modify-write hazards and write-1-to-clear flags",
            "Explain why C bit-fields are unsuitable for hardware registers",
          ],
          estMinutes: 15,
        },
        {
          slug: "integer-types-and-promotion",
          title: "Fixed-Width Integers and Integer Promotion",
          summary: "stdint types, implicit promotion, signed overflow and other traps.",
          objectives: [
            "Choose correct stdint.h types for registers and protocol fields",
            "Predict results of integer promotion and usual arithmetic conversions",
            "Avoid undefined behaviour from signed overflow and oversized shifts",
          ],
          estMinutes: 18,
        },
        {
          slug: "pointers-and-memory-layout",
          title: "Pointers, Alignment and Memory Layout",
          summary: "Stack, heap, .data/.bss, alignment, packing and endianness.",
          objectives: [
            "Map C objects to .text, .rodata, .data, .bss, stack and heap",
            "Explain alignment requirements and the cost of packed structs",
            "Serialize multi-byte values portably regardless of endianness",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "toolchain-and-build",
      title: "Toolchain and Build",
      summary: "From source to a flashable image.",
      lessons: [
        {
          slug: "compilation-pipeline",
          title: "The Cross-Compilation Pipeline",
          summary: "Preprocessor, compiler, assembler, linker, objcopy — and the files in between.",
          objectives: [
            "Describe each stage of arm-none-eabi-gcc and its outputs",
            "Read a map file to find code size by symbol",
            "Convert ELF to bin/hex and explain when each is used",
          ],
          estMinutes: 18,
        },
        {
          slug: "linker-scripts",
          title: "Linker Scripts and the Memory Map",
          summary: "MEMORY, SECTIONS, load vs run addresses, and placing code and data.",
          objectives: [
            "Write MEMORY and SECTIONS blocks for flash and RAM",
            "Explain LMA vs VMA for initialized data",
            "Place a function or buffer in a custom section",
          ],
          estMinutes: 20,
        },
        {
          slug: "startup-code",
          title: "Startup Code and the Reset Handler",
          summary: "What runs before main(): stack, .data copy, .bss zero, clocks.",
          objectives: [
            "Trace execution from reset vector to main()",
            "Implement .data copy and .bss zeroing in C",
            "Explain where SystemInit and C++ static constructors run",
          ],
          estMinutes: 18,
        },
      ],
    },
    {
      slug: "modern-cpp-embedded",
      title: "C++ for Firmware",
      summary: "Using C++ on microcontrollers without paying for what you don't use.",
      lessons: [
        {
          slug: "cpp-zero-cost-abstractions",
          title: "Zero-Cost Abstractions in Embedded C++",
          summary: "constexpr, templates, RAII and strong types that compile to the same code as hand-written C.",
          objectives: [
            "Explain which C++ features are free at run time and which are not",
            "Use constexpr and templates to move work to compile time",
            "Apply RAII to locks, interrupts and peripheral ownership",
          ],
          estMinutes: 20,
        },
        {
          slug: "cpp-without-heap-or-exceptions",
          title: "C++ Without the Heap or Exceptions",
          summary: "-fno-exceptions, -fno-rtti, static allocation, placement new and fixed-capacity containers.",
          objectives: [
            "Configure a toolchain for exception-free, RTTI-free C++",
            "Replace dynamic allocation with static pools and fixed-capacity containers",
            "Report errors without exceptions using expected-style return types",
          ],
          estMinutes: 20,
        },
        {
          slug: "cpp-type-safe-registers",
          title: "Type-Safe Register Access in C++",
          summary: "Modelling registers and bit fields with types so illegal writes fail to compile.",
          objectives: [
            "Build a register abstraction with typed fields",
            "Catch read-only and reserved-bit misuse at compile time",
            "Verify that the abstraction generates the same instructions as raw C",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "rtos-basics",
      title: "RTOS Basics",
      summary: "Tasks, schedulers and inter-task communication.",
      lessons: [
        {
          slug: "tasks-and-scheduling",
          title: "Tasks and Preemptive Scheduling",
          summary: "Task states, priorities, time slicing and context switches.",
          objectives: [
            "Describe task states and transitions",
            "Explain how PendSV and SysTick implement context switching",
            "Size task stacks and detect overflow",
          ],
          estMinutes: 20,
        },
        {
          slug: "queues-and-semaphores",
          title: "Queues, Semaphores and Mutexes",
          summary: "Choosing the right primitive for communication and protection.",
          objectives: [
            "Pass data between tasks and ISRs with queues",
            "Distinguish binary semaphores, counting semaphores and mutexes",
            "Use task notifications as a lightweight alternative",
          ],
          estMinutes: 20,
        },
        {
          slug: "priority-inversion",
          title: "Priority Inversion and Deadlock",
          summary: "Classic failures and how priority inheritance prevents them.",
          objectives: [
            "Explain unbounded priority inversion with an example",
            "Describe priority inheritance and ceiling protocols",
            "Avoid deadlock with lock ordering",
          ],
          estMinutes: 18,
        },
      ],
    },
    {
      slug: "firmware-design",
      title: "Firmware Design",
      summary: "Structuring firmware that stays maintainable.",
      lessons: [
        {
          slug: "state-machines",
          title: "Finite State Machines",
          summary: "Switch-based, table-driven and hierarchical state machines.",
          objectives: [
            "Model a device behaviour as states, events and transitions",
            "Implement a table-driven FSM in C",
            "Know when hierarchical state machines help",
          ],
          estMinutes: 20,
        },
        {
          slug: "event-driven-architecture",
          title: "Event-Driven Architecture",
          summary: "Super-loops, active objects and message passing.",
          objectives: [
            "Compare super-loop, RTOS-task and active-object designs",
            "Decouple modules with event queues",
            "Design a hardware abstraction layer",
          ],
          estMinutes: 18,
        },
      ],
    },
    {
      slug: "debugging",
      title: "Debugging",
      summary: "Tools and techniques for on-target debugging.",
      lessons: [
        {
          slug: "swd-and-gdb",
          title: "SWD, JTAG and GDB",
          summary: "Debug probes, OpenOCD, breakpoints and watchpoints.",
          objectives: [
            "Connect a debug probe and start a GDB session via OpenOCD",
            "Use hardware breakpoints and data watchpoints",
            "Inspect peripheral registers with SVD files",
          ],
          estMinutes: 18,
        },
        {
          slug: "hardfault-analysis",
          title: "HardFault Analysis",
          summary: "Decoding fault status registers and the stacked frame.",
          objectives: [
            "Read CFSR, HFSR, MMFAR and BFAR to classify a fault",
            "Recover the faulting PC from the exception stack frame",
            "Write a fault handler that logs useful context",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "shipping",
      title: "Shipping Firmware",
      summary: "Bootloaders, power and testing.",
      lessons: [
        {
          slug: "bootloaders-and-ota",
          title: "Bootloaders and OTA Updates",
          summary: "A/B images, image verification, rollback and secure boot.",
          objectives: [
            "Design a dual-bank update with rollback",
            "Verify image integrity and authenticity before boot",
            "Jump from a bootloader to an application safely",
          ],
          estMinutes: 20,
        },
        {
          slug: "low-power-design",
          title: "Low-Power Design",
          summary: "Sleep modes, wake sources and measuring current.",
          objectives: [
            "Choose between sleep, stop and standby modes",
            "Configure wake-up sources and retain state",
            "Measure and budget average current consumption",
          ],
          estMinutes: 18,
        },
        {
          slug: "testing-firmware",
          title: "Testing Firmware on the Host",
          summary: "Unit tests, mocks for hardware and CI for embedded code.",
          objectives: [
            "Structure code so logic is testable off-target",
            "Mock register access and HAL calls",
            "Run firmware unit tests in CI",
          ],
          estMinutes: 18,
        },
      ],
    },
    {
      slug: "concurrency-memory-model",
      title: "Concurrency and the Memory Model",
      summary: "Data races, atomics, memory ordering and lock-free data structures.",
      lessons: [
        {
          slug: "memory-model-and-atomics",
          title: "The C/C++ Memory Model and Atomics",
          summary: "Why volatile is not enough: data races, atomics, acquire/release ordering, and what the compiler and CPU actually emit.",
          objectives: [
            "Define a data race and explain why it is undefined behaviour",
            "Choose between relaxed, acquire/release and seq_cst ordering and justify it",
            "Read the AArch64 code a compiler emits for atomics (LDAR/STLR, LDXR/STXR, LSE)",
            "Explain when volatile is still correct (MMIO) and when it is a bug",
          ],
          estMinutes: 26,
        },
        {
          slug: "lock-free-programming",
          title: "Lock-Free Data Structures",
          summary: "SPSC and MPMC ring buffers, compare-and-swap loops, ABA, and progress guarantees.",
          objectives: [
            "Implement a single-producer single-consumer ring buffer with correct ordering",
            "Write a compare-and-swap loop and explain spurious failure",
            "Explain the ABA problem and two ways to defeat it",
            "Distinguish lock-free, wait-free and obstruction-free, and say when a lock is the better choice",
          ],
          estMinutes: 26,
        },
      ],
    },
    {
      slug: "language-rules",
      title: "Language Rules That Bite",
      summary: "Undefined behaviour, aliasing, object lifetime and the C++ object model.",
      lessons: [
        {
          slug: "ub-aliasing-lifetime",
          title: "Undefined Behaviour, Strict Aliasing and Object Lifetime",
          summary: "What the optimiser assumes about your code, and how to write C that survives -O2.",
          objectives: [
            "Classify behaviour as undefined, unspecified or implementation-defined",
            "Explain strict aliasing and type-pun safely with memcpy",
            "Reason about storage duration, object lifetime and thread-local storage",
            "Use UBSan and ASan to catch these bugs early",
          ],
          estMinutes: 24,
        },
        {
          slug: "cpp-object-model",
          title: "The C++ Object Model: Layout, Virtual Dispatch and Move Semantics",
          summary: "What a class costs in memory and cycles, how virtual calls work, and how ownership moves.",
          objectives: [
            "Predict object layout including vptr placement",
            "Explain virtual dispatch, its cost and alternatives (CRTP, function pointers)",
            "Apply move semantics and the rule of zero/five",
            "Choose between unique_ptr, references and static ownership in firmware",
          ],
          estMinutes: 24,
        },
      ],
    },
  ],
};
