import type { SeedTrack } from "./types";

export const armSoc: SeedTrack = {
  slug: "arm-soc",
  title: "ARM and SoC Architecture",
  description: "From the Cortex-M core and its peripherals to Cortex-A application processors, caches, virtual memory and SoC integration.",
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
          estMinutes: 18,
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
          estMinutes: 18,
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
          estMinutes: 20,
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
          estMinutes: 18,
        },
        {
          slug: "gic-interrupt-controller",
          title: "The Arm GIC: Interrupts on Application Processors",
          summary: "Distributor, redistributors and CPU interfaces; SPIs, PPIs, SGIs and LPIs; affinity routing and priority.",
          objectives: [
            "Explain the GICv3 components and interrupt types",
            "Trace an interrupt from assertion to acknowledge and end-of-interrupt",
            "Explain affinity routing, ITS and MSIs on Arm servers",
          ],
          estMinutes: 22,
        },
      ],
    },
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
          estMinutes: 18,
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
          estMinutes: 22,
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
          estMinutes: 18,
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
          estMinutes: 20,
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
          estMinutes: 20,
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
          estMinutes: 22,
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
          estMinutes: 20,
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
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "cortex-a-and-soc-cores",
      title: "Application Cores",
      summary: "Cortex-A and Cortex-R: caches, virtual memory and privilege.",
      lessons: [
        {
          slug: "arm-profiles-a-r-m",
          title: "Cortex-A, Cortex-R and Cortex-M Compared",
          summary: "Why application, real-time and microcontroller profiles exist, and what each trades off.",
          objectives: [
            "Compare A, R and M profiles on MMU/MPU, determinism and performance",
            "Explain big.LITTLE and heterogeneous SoCs with M-class companions",
            "Pick a core profile for a given product requirement",
          ],
          estMinutes: 18,
        },
        {
          slug: "caches-and-coherency",
          title: "Caches and Coherency",
          summary: "Cache organisation, write policies, maintenance operations and DMA coherency.",
          objectives: [
            "Describe set-associative caches, lines and write-back vs write-through",
            "Perform clean and invalidate operations around DMA",
            "Explain hardware coherency (ACE/CHI) vs software maintenance",
          ],
          estMinutes: 20,
        },
        {
          slug: "mmu-and-virtual-memory",
          title: "The MMU and Virtual Memory",
          summary: "Translation tables, TLBs, memory attributes and why device memory is special.",
          objectives: [
            "Walk a two-stage translation and explain the TLB",
            "Choose Normal vs Device memory attributes",
            "Explain how the kernel maps peripheral registers with ioremap",
          ],
          estMinutes: 22,
        },
        {
          slug: "exception-levels-and-trustzone",
          title: "Exception Levels and TrustZone",
          summary: "EL0–EL3, secure and non-secure worlds, and trusted firmware.",
          objectives: [
            "Describe ARMv8-A exception levels and what runs at each",
            "Explain the secure/non-secure split and the secure monitor",
            "Trace the role of TF-A and OP-TEE in a modern SoC",
          ],
        },
      ],
    },
    {
      slug: "soc-integration",
      title: "SoC Integration",
      summary: "How the pieces of a system-on-chip are connected, powered and booted.",
      lessons: [
        {
          slug: "soc-boot-flow",
          title: "SoC Boot Flow: Boot ROM to Operating System",
          summary: "Boot ROM, first-stage loaders, TF-A, U-Boot and kernel hand-off.",
          objectives: [
            "Trace each boot stage and what it initializes",
            "Explain boot media selection and fallback",
            "Describe a chain of trust from ROM to kernel",
          ],
          estMinutes: 20,
        },
        {
          slug: "amba-interconnect",
          title: "AMBA Interconnect: AXI, AHB and APB",
          summary: "Bus protocols, outstanding transactions, QoS and why peripheral writes can be slow.",
          objectives: [
            "Compare AXI, AHB and APB and where each is used",
            "Explain AXI channels, IDs and outstanding transactions",
            "Reason about write buffering and posted writes on peripheral buses",
          ],
          estMinutes: 20,
        },
        {
          slug: "soc-power-clocks-resets",
          title: "Power Domains, Clocks and Resets in SoCs",
          summary: "Power islands, clock trees, reset controllers and sequencing.",
          objectives: [
            "Explain power domains, retention and isolation",
            "Describe clock and reset controller sequencing for a peripheral",
            "Debug a block that is unclocked or held in reset",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "microarchitecture-memory-system",
      title: "Microarchitecture and the Memory System",
      summary: "Pipelines, speculation, coherence, barriers and writing cache-friendly code.",
      lessons: [
        {
          slug: "cpu-microarchitecture",
          title: "Pipelines, Branch Prediction and Out-of-Order Execution",
          summary: "How a modern core really executes your code, and why it matters for performance and security.",
          objectives: [
            "Explain pipeline hazards and how forwarding and stalls resolve them",
            "Explain branch prediction and measure the cost of a misprediction",
            "Describe out-of-order execution, the reorder buffer and why stores are buffered",
            "Explain how speculative execution leads to Spectre-class leaks",
          ],
          estMinutes: 24,
        },
        {
          slug: "coherence-and-barriers",
          title: "Cache Coherence, MESI and Memory Barriers",
          summary: "How multicore caches agree, why the Arm memory model is weak, and what DMB, DSB and ISB really do.",
          objectives: [
            "Walk a cache line through MESI/MOESI states for a given access sequence",
            "Contrast snooping and directory-based coherence",
            "Explain the Arm weakly-ordered memory model with litmus tests",
            "Choose DMB, DSB or ISB (or acquire/release instructions) for a given ordering problem",
          ],
          estMinutes: 26,
        },
        {
          slug: "cache-aware-programming",
          title: "Cache-Aware Programming and False Sharing",
          summary: "Locality, data layout, prefetching and measuring what the cache does to your code.",
          objectives: [
            "Estimate the cost of a cache miss and of a TLB miss",
            "Choose array-of-structs or struct-of-arrays for an access pattern",
            "Detect and fix false sharing, with measurements",
            "Apply blocking and prefetching where they help",
          ],
          estMinutes: 22,
        },
      ],
    },
  ],
};
