// Concept-level coverage map for the eight areas of the curriculum brief (A–H). Pure data.
// docs/curriculum-coverage-matrix.md is generated from this by `npm run coverage`; status is computed
// from evidence (written lessons, exercises, drills), never typed by hand. See coverage-matrix.ts.

export type Concept = {
  topic: string;
  /** Lesson slugs that teach it (only hand-written lessons count). */
  lessons: string[];
  /** Exercise or drill slugs that make the learner apply it. */
  practice?: string[];
  /** Known shallowness: forces at most "partial" even with lessons and practice. */
  shallow?: string;
  /** What is still planned or missing. */
  todo?: string;
};

export type Area = { key: string; title: string; concepts: Concept[] };

export const AREAS: Area[] = [
  {
    key: "A",
    title: "Advanced Embedded C and C++",
    concepts: [
      {
        topic: "Pointers, memory layout, alignment, padding",
        lessons: ["pointers-and-memory-layout"],
        practice: ["endian-serialization", "fixed-block-pool"],
      },
      {
        topic: "Storage duration, object lifetime, ownership",
        lessons: ["ub-aliasing-lifetime", "cpp-object-model"],
        practice: ["dma-use-after-free"],
      },
      {
        topic: "Undefined vs implementation-defined behaviour, strict aliasing",
        lessons: ["ub-aliasing-lifetime", "integer-types-and-promotion"],
        practice: ["integer-promotion-review"],
      },
      {
        topic: "Integer promotion and conversions",
        lessons: ["integer-types-and-promotion"],
        practice: ["integer-promotion-review", "field-insert-extract"],
      },
      {
        topic: "volatile, MMIO, register access",
        lessons: ["volatile-and-mmio", "bit-manipulation", "cpp-type-safe-registers"],
        practice: ["register-field-macros", "field-insert-extract", "cpp-typed-register-field"],
      },
      { topic: "Endianness and serialisation", lessons: ["pointers-and-memory-layout"], practice: ["endian-serialization"] },
      {
        topic: "Linker scripts, sections, startup code",
        lessons: ["linker-scripts", "startup-code", "compilation-pipeline"],
        practice: ["corrupted-global"],
      },
      {
        topic: "C++ object model, virtual dispatch, RAII, move semantics",
        lessons: ["cpp-object-model", "cpp-zero-cost-abstractions"],
        practice: ["cpp-irq-guard", "cpp-move-only-handle", "cpp-delegate"],
      },
      { topic: "C++ without heap or exceptions", lessons: ["cpp-without-heap-or-exceptions"], practice: ["fixed-block-pool", "cpp-static-vector", "cpp-result-type"] },
      {
        topic: "C11/C++ memory model and atomics",
        lessons: ["memory-model-and-atomics"],
        practice: ["flag-handoff-ordering", "spsc-ring-buffer"],
      },
      {
        topic: "Lock-free programming (SPSC, CAS, ABA, reclamation)",
        lessons: ["lock-free-programming"],
        practice: ["spsc-ring-indices", "lock-free-queue-review"],
      },
      { topic: "Cache-aware programming, false sharing", lessons: ["cache-aware-programming"], practice: ["spsc-ring-buffer"] },
      { topic: "Fixed-point arithmetic in C", lessons: ["fixed-and-floating-point"], practice: ["q15-math", "fixed-point-pi"] },
      {
        topic: "MISRA C, static analysis, coding standards",
        lessons: ["coding-standards-static-analysis"],
        practice: ["misra-code-review"],
      },
    ],
  },
  {
    key: "B",
    title: "ARM and Computer Architecture",
    concepts: [
      { topic: "Cortex-A/R/M profiles", lessons: ["arm-profiles-a-r-m", "cortex-m-overview"], practice: ["interrupt-latency-budget"] },
      {
        topic: "Exception levels, TrustZone, secure boot chain",
        lessons: ["exception-levels-and-trustzone", "soc-boot-flow", "firmware-signing-and-security"],
        practice: ["exception-levels-boot"],
      },
      {
        topic: "NVIC, priorities, interrupt latency",
        lessons: ["nvic-and-isrs", "interrupt-latency"],
        practice: ["priority-grouping", "interrupt-latency-budget"],
      },
      {
        topic: "GIC (distributor, redistributors, LPIs)",
        lessons: ["gic-interrupt-controller"],
        practice: ["gic-acknowledge-eoi", "gic-interrupt-wiring"],
      },
      {
        topic: "MMU, page tables, TLB; MPU",
        lessons: ["mmu-and-virtual-memory", "linux-virtual-memory"],
        practice: ["rtos-stack-overflow"],
      },
      {
        topic: "Caches, write-back vs write-through, DMA maintenance",
        lessons: ["caches-and-coherency", "dma"],
        practice: ["dma-cache-maintenance"],
      },
      {
        topic: "Coherence (MESI), barriers, Arm memory ordering",
        lessons: ["coherence-and-barriers", "memory-model-and-atomics"],
        practice: ["flag-handoff-ordering", "ring-desc-reclaim"],
      },
      {
        topic: "Pipelines, branch prediction, out-of-order, speculation",
        lessons: ["cpu-microarchitecture"],
        practice: ["perf-regression"],
      },
      {
        topic: "Interconnects (AMBA), memory map, buses",
        lessons: ["amba-interconnect", "memory-map-and-buses"],
        practice: ["posted-write-surprises"],
      },
      { topic: "Hardware performance counters", lessons: ["performance-profiling"], practice: ["perf-regression"] },
    ],
  },
  {
    key: "C",
    title: "Embedded Linux and Kernel Development",
    concepts: [
      {
        topic: "Processes, threads, syscalls, context switch, scheduler",
        lessons: ["linux-processes-and-scheduler"],
        practice: ["blocking-read-walkthrough"],
      },
      {
        topic: "Virtual memory, page faults, allocators, reclaim",
        lessons: ["linux-virtual-memory", "memory-for-drivers"],
        practice: ["first-touch-latency", "contiguous-alloc-fails"],
      },
      {
        topic: "Modules, character, platform drivers, driver model",
        lessons: ["kernel-modules-basics", "character-device-drivers", "platform-drivers", "linux-device-model"],
        practice: ["platform-probe", "linux-chardev-rw"],
      },
      {
        topic: "Device tree, devm resources, probe deferral",
        lessons: ["device-tree-fundamentals", "devm-managed-resources"],
        practice: ["platform-probe", "linux-devm-unwind", "linux-of-match"],
      },
      {
        topic: "Interrupts, threaded IRQs, workqueues, timers",
        lessons: ["linux-interrupt-handling", "kernel-timers-and-workqueues"],
        practice: ["threaded-irq-i2c", "timer-management"],
      },
      {
        topic: "DMA API, descriptor rings, NAPI",
        lessons: ["linux-dma-api", "pcie-driver-basics"],
        practice: ["rx-ring-driver", "ring-desc-reclaim"],
      },
      { topic: "IOMMU / SMMU", lessons: ["iommu-and-dma-remapping"], practice: ["dma-use-after-free", "bitmap-allocator"] },
      {
        topic: "Kernel locking, atomics, lockdep",
        lessons: ["kernel-locking", "concurrency-bug-debugging"],
        practice: ["kernel-oops-null"],
      },
      {
        topic: "RCU internals",
        lessons: ["rcu-in-depth", "kernel-locking", "coherence-and-barriers"],
        practice: ["linux-rcu-grace-period", "rcu-lookup-review"],
      },
      { topic: "Power management (runtime PM, suspend)", lessons: ["linux-power-management"], practice: ["platform-probe"] },
      {
        topic: "Oops analysis, ftrace, KGDB, perf",
        lessons: ["oops-analysis", "kernel-debugging-tracing", "performance-profiling"],
        practice: ["kernel-oops-null", "perf-regression"],
      },
      { topic: "Boot flow, Yocto/Buildroot", lessons: ["embedded-linux-boot-flow", "yocto-and-buildroot"], practice: ["no-rootfs-after-update"] },
      {
        topic: "ACPI and UEFI",
        lessons: ["uefi-acpi-platform-firmware"],
        practice: ["acpi-sensor-missing"],
      },
      { topic: "Hands-on kernel module labs", lessons: [], todo: "needs a QEMU lab environment in the runner; logic-only exercises exist" },
    ],
  },
  {
    key: "D",
    title: "GPU and Semiconductor Systems",
    concepts: [
      {
        topic: "SIMT execution, warps, SMs/CUs",
        lessons: ["gpu-architecture-overview", "gpu-simt-and-occupancy"],
        practice: ["gpu-occupancy", "gpu-occupancy-calc"],
      },
      { topic: "Occupancy and resource limits", lessons: ["gpu-simt-and-occupancy"], practice: ["gpu-occupancy", "gpu-occupancy-calc"] },
      {
        topic: "Memory hierarchy, coalescing, bank conflicts, CUDA basics",
        lessons: ["gpu-memory-hierarchy"],
        practice: ["gpu-coalescing"],
      },
      {
        topic: "Roofline, bandwidth, PCIe/NVLink arithmetic, streams",
        lessons: ["gpu-performance-analysis", "performance-math"],
        practice: ["gpu-coalescing", "gpu-roofline-two-kernels"],
      },
      {
        topic: "Command submission and GPU memory management",
        lessons: ["gpu-command-submission", "gpu-memory-management"],
        practice: ["gpu-ring-review", "gpu-unmap-race", "gpu-hang-recovery"],
      },
      { topic: "Fences, CPU–GPU synchronisation, hang recovery", lessons: ["gpu-sync-and-recovery"], practice: ["gpu-hang-recovery", "gpu-fence-timeline"] },
      {
        topic: "GPU microcontrollers and firmware responsibilities",
        lessons: ["gpu-microcontrollers", "gpu-subsystem-architecture"],
        practice: ["gpu-hang-recovery", "gpu-scheduler-firmware"],
      },
      {
        topic: "Power and thermal management",
        lessons: ["power-thermal-management", "soc-power-clocks-resets"],
        practice: ["gpu-power-clock-dive"],
      },
      {
        topic: "Pre-silicon, post-silicon bring-up, DFT/fuses",
        lessons: ["pre-silicon-validation", "post-silicon-bringup", "dft-fuses-production"],
        practice: ["intermittent-boot"],
      },
      {
        topic: "Running GPU code",
        lessons: [],
        todo: "no GPU in the build environment: kernels are compiled and checked with ptxas, not executed",
      },
    ],
  },
  {
    key: "E",
    title: "Advanced Debugging and Performance Engineering",
    concepts: [
      {
        topic: "Debugging methodology, root cause, intermittent failures",
        lessons: ["debugging-methodology"],
        practice: ["intermittent-boot", "perf-regression"],
      },
      { topic: "JTAG/SWD, GDB, watchpoints", lessons: ["swd-and-gdb", "memory-corruption-debugging"], practice: ["corrupted-global"] },
      {
        topic: "Stack, heap, use-after-free corruption",
        lessons: ["memory-corruption-debugging", "hardfault-analysis"],
        practice: ["corrupted-global", "rtos-stack-overflow", "dma-use-after-free", "fix-frame-parser"],
      },
      {
        topic: "Races and deadlocks (TSan, lockdep)",
        lessons: ["concurrency-bug-debugging"],
        practice: ["lock-free-queue-review", "nested-critical-sections", "fix-isr-races"],
      },
      { topic: "Profiling, PMU counters, flame graphs", lessons: ["performance-profiling"], practice: ["perf-regression"] },
      {
        topic: "Latency and throughput analysis",
        lessons: ["performance-math", "interrupt-latency"],
        practice: ["interrupt-latency-budget"],
      },
      {
        topic: "Logic analyser / oscilloscope, HW–SW co-debugging",
        lessons: ["hw-sw-co-debugging", "debugging-methodology"],
        practice: ["spi-capture-analysis"],
      },
      {
        topic: "Boot and watchdog failures",
        lessons: ["boot-failure-debugging", "watchdogs", "debugging-methodology"],
        practice: ["intermittent-boot"],
      },
      { topic: "Trace (ETM/ITM, CoreSight)", lessons: ["hw-sw-co-debugging"], practice: ["itm-trace-decode"] },
    ],
  },
  {
    key: "F",
    title: "Real-Time and Safety-Critical Systems",
    concepts: [
      {
        topic: "Fixed-priority scheduling, RMS, EDF, response-time analysis",
        lessons: ["tasks-and-scheduling", "rt-schedulability-analysis"],
        practice: ["response-time-analysis", "rm-response-time"],
      },
      {
        topic: "Priority inversion, inheritance, ceiling, blocking terms",
        lessons: ["priority-inversion", "rt-schedulability-analysis"],
        practice: ["blocking-ceiling", "priority-inversion-explain"],
      },
      {
        topic: "WCET, cyclic executives, multicore interference",
        lessons: ["deterministic-scheduling-wcet", "arinc-653-partitioning"],
        practice: ["multicore-interference", "cyclic-schedule-check", "arinc653-partition-window"],
      },
      {
        topic: "Redundancy, voting, fault detection and isolation",
        lessons: ["redundancy-and-voting", "autoland-architecture"],
        practice: ["fbw-computer-architecture"],
      },
      { topic: "FMEA, FTA, FMEDA, diagnostic coverage, common cause", lessons: ["safety-analysis"], practice: ["fmea-review"] },
      { topic: "DO-178C", lessons: ["do-178c"], practice: ["dal-assignment"] },
      { topic: "ARP4754B / ARP4761A, FDAL/IDAL", lessons: ["arp4754a-arp4761"], practice: ["dal-assignment"] },
      {
        topic: "ISO 26262, ASIL decomposition",
        lessons: ["iso-26262-fundamentals", "safety-analysis", "firmware-safety-mechanisms"],
        practice: ["asil-decomposition"],
      },
      { topic: "PREEMPT_RT latency", lessons: ["preempt-rt-latency"], practice: ["cyclictest-tail", "rt-loop-code-review"] },
      { topic: "DO-254", lessons: ["do-254-hardware"], practice: ["do-254-fpga-review"] },
      { topic: "ISO 21448 (SOTIF)", lessons: ["sotif-iso-21448"], practice: ["sotif-aeb-triggering"] },
      { topic: "Automotive SPICE", lessons: ["system-architecture-method"], shallow: "process context only" },
    ],
  },
  {
    key: "G",
    title: "System Design and Architecture",
    concepts: [
      {
        topic: "Requirements decomposition, partitioning, interfaces, traceability",
        lessons: ["system-architecture-method"],
        practice: ["fbw-computer-architecture"],
      },
      {
        topic: "Design interview method and budgets",
        lessons: ["embedded-system-design-interviews", "design-practice-data-logger"],
        practice: ["battery-logger", "ota-update-design"],
      },
      {
        topic: "Safety architecture (FBW, autoland)",
        lessons: ["autoland-architecture", "redundancy-and-voting"],
        practice: ["fbw-computer-architecture"],
      },
      {
        topic: "Update and security architecture",
        lessons: ["bootloaders-and-ota", "firmware-signing-and-security", "ecu-secure-boot-hsm", "vehicle-ota-updates"],
        practice: ["ota-update-design"],
      },
      { topic: "Power architecture", lessons: ["low-power-design"], practice: ["battery-logger"] },
      {
        topic: "In-vehicle networks: CAN, ISO-TP, UDS diagnostics and reprogramming",
        lessons: ["can-basics", "can-bootloader-flashing", "uds-diagnostics"],
        practice: ["can-bus-off-debug", "uds-flash-nrc"],
      },
      {
        topic: "AUTOSAR Classic: software components, RTE, communication stack",
        lessons: ["autosar-classic"],
        practice: ["autosar-signal-integration"],
      },
      {
        topic: "Event-driven and state-machine architecture",
        lessons: ["event-driven-architecture", "state-machines"],
        practice: ["button-state-machine"],
      },
      {
        topic: "Scenario practice (FMS, autoland, FBW, ADAS, BMS, gateway, autonomy, GPU)",
        lessons: ["embedded-system-design-interviews"],
        practice: ["fbw-computer-architecture"],
        shallow: "Studio scenarios are self-scored (AI review optional)",
      },
    ],
  },
  {
    key: "H",
    title: "Engineering Mathematics and Fundamentals",
    concepts: [
      {
        topic: "Binary, bit manipulation, two's complement",
        lessons: ["bit-manipulation", "integer-types-and-promotion"],
        practice: ["power-of-two-and-popcount", "bitmap-allocator"],
      },
      {
        topic: "Fixed-point and floating-point representation",
        lessons: ["fixed-and-floating-point"],
        practice: ["q15-math", "fixed-point-pi"],
      },
      {
        topic: "Probability for reliability (rates, FTA arithmetic, latent faults)",
        lessons: ["safety-analysis", "arp4754a-arp4761"],
        practice: ["fbw-computer-architecture"],
      },
      { topic: "Throughput, bandwidth, Little's law, queueing", lessons: ["performance-math"], practice: ["perf-regression", "latency-histogram"] },
      {
        topic: "Algorithmic complexity for embedded data structures",
        lessons: ["performance-math", "systems-data-structures"],
        practice: ["timer-management", "bitmap-allocator"],
      },
      {
        topic: "CRC and error detection",
        lessons: ["can-basics", "uart-basics"],
        practice: ["crc8-frame-check"],
        shallow: "CRC maths is taught in the exercise prompt, not a lesson",
      },
      {
        topic: "Signal processing basics (sampling, filtering)",
        lessons: ["adc"],
        shallow: "oversampling only",
        todo: "no lesson or outline yet",
      },
    ],
  },
];
