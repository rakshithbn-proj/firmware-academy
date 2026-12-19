import {
  BIT_MANIPULATION,
  INTEGER_TYPES_AND_PROMOTION,
  NVIC_AND_ISRS,
  POINTERS_AND_MEMORY_LAYOUT,
  UART_BASICS,
  VOLATILE_AND_MMIO,
} from "./lessons-content";

export type SeedLesson = {
  slug: string;
  title: string;
  summary: string;
  objectives: string[];
  estMinutes?: number;
  contentMd?: string;
};
export type SeedModule = { slug: string; title: string; summary: string; lessons: SeedLesson[] };
export type SeedTrack = { slug: string; title: string; description: string; icon: string; modules: SeedModule[] };

/**
 * The curriculum. Slugs are stable identifiers — never rename a slug that has shipped, or progress
 * for that lesson is orphaned. Add new items anywhere; order comes from array position.
 */
export const curriculum: SeedTrack[] = [
  {
    slug: "embedded-c",
    title: "Embedded C Foundations",
    description: "The C you need on bare metal: volatile, bits, integer rules, memory and the toolchain.",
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
            contentMd: VOLATILE_AND_MMIO,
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
            contentMd: BIT_MANIPULATION,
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
            contentMd: INTEGER_TYPES_AND_PROMOTION,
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
            contentMd: POINTERS_AND_MEMORY_LAYOUT,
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
          },
        ],
      },
    ],
  },
  {
    slug: "mcu-fundamentals",
    title: "Microcontroller Fundamentals",
    description: "How a Cortex-M MCU is organized: core, buses, clocks and interrupts.",
    icon: "chip",
    modules: [
      {
        slug: "mcu-architecture",
        title: "Architecture",
        summary: "Core, memory map and clock tree.",
        lessons: [
          {
            slug: "cortex-m-overview",
            title: "ARM Cortex-M Overview",
            summary: "M0/M3/M4/M7/M33 families, registers, modes and the Thumb-2 ISA.",
            objectives: [
              "Compare Cortex-M profiles and their key features (FPU, DSP, MPU, TrustZone)",
              "Name the core registers and the role of MSP/PSP",
              "Explain thread vs handler mode and privilege levels",
            ],
          },
          {
            slug: "memory-map-and-buses",
            title: "Memory Map and Bus Matrix",
            summary: "Code, SRAM, peripheral and system regions; AHB/APB buses.",
            objectives: [
              "Locate regions in the Cortex-M 4 GB address space",
              "Explain why peripherals sit on different buses and clock domains",
              "Reason about wait states and flash accelerators",
            ],
          },
          {
            slug: "clocks-and-plls",
            title: "Clocks, Oscillators and PLLs",
            summary: "HSI/HSE/LSE, PLL configuration and peripheral clock gating.",
            objectives: [
              "Configure a PLL from a crystal to a target system clock",
              "Explain clock gating and why peripherals start disabled",
              "Calculate peripheral clock frequencies through prescalers",
            ],
          },
        ],
      },
      {
        slug: "interrupts",
        title: "Interrupts",
        summary: "Exceptions, the NVIC, and writing safe ISRs.",
        lessons: [
          {
            slug: "nvic-and-isrs",
            title: "The NVIC and Interrupt Service Routines",
            summary: "Vector table, enabling interrupts, priorities and good ISR design.",
            objectives: [
              "Describe the vector table and exception entry",
              "Enable an interrupt at peripheral, NVIC and core level",
              "Write short, correct ISRs and critical sections",
            ],
            estMinutes: 20,
            contentMd: NVIC_AND_ISRS,
          },
          {
            slug: "interrupt-latency",
            title: "Interrupt Latency and Jitter",
            summary: "Measuring and minimizing response time.",
            objectives: [
              "Identify the components of interrupt latency",
              "Measure latency with a GPIO toggle and a logic analyzer",
              "Reduce jitter caused by critical sections and flash wait states",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "peripherals",
    title: "Peripherals and Protocols",
    description: "GPIO, timers, serial buses, ADC and DMA — the everyday toolkit.",
    icon: "plug",
    modules: [
      {
        slug: "digital-io-and-timers",
        title: "Digital I/O and Timers",
        summary: "Pins, timers, PWM and watchdogs.",
        lessons: [
          {
            slug: "gpio",
            title: "GPIO: Modes, Pull-ups and Debouncing",
            summary: "Push-pull vs open-drain, pull resistors, alternate functions, debouncing.",
            objectives: [
              "Configure GPIO mode, speed, pull and alternate function",
              "Choose push-pull or open-drain for a given circuit",
              "Debounce a mechanical button in software",
            ],
          },
          {
            slug: "timers-and-pwm",
            title: "Timers and PWM",
            summary: "Prescalers, auto-reload, compare channels and PWM generation.",
            objectives: [
              "Compute prescaler and auto-reload values for a target frequency",
              "Generate PWM with a given duty cycle",
              "Use input capture to measure a pulse width",
            ],
          },
          {
            slug: "watchdogs",
            title: "Watchdog Timers",
            summary: "Independent and window watchdogs and how to feed them correctly.",
            objectives: [
              "Explain independent vs window watchdogs",
              "Design a feeding strategy that detects stuck tasks",
              "Record and report the reset cause",
            ],
          },
        ],
      },
      {
        slug: "serial-protocols",
        title: "Serial Protocols",
        summary: "UART, SPI, I²C and CAN.",
        lessons: [
          {
            slug: "uart-basics",
            title: "UART: Asynchronous Serial",
            summary: "Framing, baud rates, levels and robust reception.",
            objectives: [
              "Describe a UART frame and compute throughput",
              "Calculate a baud divider and tolerate clock error",
              "Receive reliably with interrupts or DMA and a ring buffer",
            ],
            estMinutes: 20,
            contentMd: UART_BASICS,
          },
          {
            slug: "spi",
            title: "SPI: Serial Peripheral Interface",
            summary: "Clock polarity/phase, chip select and full-duplex transfers.",
            objectives: [
              "Explain CPOL/CPHA and the four SPI modes",
              "Drive chip select correctly for multi-byte transactions",
              "Read a sensor register over SPI",
            ],
          },
          {
            slug: "i2c",
            title: "I²C: Inter-Integrated Circuit",
            summary: "Open-drain bus, addressing, ACK/NACK, clock stretching and bus recovery.",
            objectives: [
              "Describe start/stop conditions, addressing and ACK",
              "Size pull-up resistors for bus capacitance and speed",
              "Recover a stuck bus by clocking out SCL",
            ],
          },
          {
            slug: "can-basics",
            title: "CAN Bus Basics",
            summary: "Differential signalling, arbitration, frames and error handling.",
            objectives: [
              "Explain bitwise arbitration and message priority",
              "Describe standard vs extended frames and filters",
              "Interpret error counters and bus-off recovery",
            ],
          },
        ],
      },
      {
        slug: "analog-and-dma",
        title: "Analog and DMA",
        summary: "Sampling the world and moving data without the CPU.",
        lessons: [
          {
            slug: "adc",
            title: "Analog-to-Digital Converters",
            summary: "Resolution, sampling time, reference voltage and noise.",
            objectives: [
              "Convert raw ADC counts to volts",
              "Choose sampling time for a given source impedance",
              "Reduce noise with oversampling and averaging",
            ],
          },
          {
            slug: "dma",
            title: "Direct Memory Access",
            summary: "Channels, streams, circular mode and cache coherency.",
            objectives: [
              "Configure a peripheral-to-memory DMA transfer",
              "Use circular and double-buffer modes for continuous data",
              "Handle cache coherency on Cortex-M7",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "rtos",
    title: "RTOS and Concurrency",
    description: "Tasks, scheduling, synchronization and firmware architecture.",
    icon: "layers",
    modules: [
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
          },
        ],
      },
    ],
  },
  {
    slug: "debug-and-production",
    title: "Debugging and Production Firmware",
    description: "Finding bugs on target and shipping firmware that survives the field.",
    icon: "bug",
    modules: [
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
          },
        ],
      },
    ],
  },
];
