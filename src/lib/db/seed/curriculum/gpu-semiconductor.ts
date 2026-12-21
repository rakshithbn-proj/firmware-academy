import type { SeedTrack } from "./types";

export const gpuSemiconductor: SeedTrack = {
  slug: "gpu-semiconductor",
  title: "GPU and Semiconductor Firmware",
  description:
    "Firmware inside GPUs and large SoCs: command submission, memory, power and thermal control, security, and silicon bring-up.",
  icon: "gpu",
  modules: [
    {
      slug: "gpu-architecture",
      title: "GPU Architecture for Firmware Engineers",
      summary: "How a GPU is organised and fed with work.",
      lessons: [
        {
          slug: "gpu-architecture-overview",
          title: "GPU Architecture for Firmware Engineers",
          summary: "Shader cores, SIMT execution, fixed-function blocks and the control processors around them.",
          objectives: [
            "Describe the major blocks of a modern GPU",
            "Explain SIMT execution and occupancy at a high level",
            "Identify which blocks are managed by firmware",
          ],
          estMinutes: 20,
        },
        {
          slug: "gpu-command-submission",
          title: "Command Submission and Scheduling",
          summary: "Ring buffers, doorbells, contexts and hardware scheduling.",
          objectives: [
            "Trace a command from user-mode driver to GPU execution",
            "Explain ring buffers, doorbells and fences",
            "Describe how firmware schedules contexts and handles preemption",
          ],
          estMinutes: 20,
        },
        {
          slug: "gpu-memory-management",
          title: "GPU Memory: VRAM, GPU MMU and Page Tables",
          summary: "Address spaces, page tables, unified memory and memory protection.",
          objectives: [
            "Explain per-context GPU virtual address spaces",
            "Describe how GPU page tables and TLBs are managed",
            "Reason about migrating pages between system memory and VRAM",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "gpu-firmware",
      title: "GPU and SoC Firmware Roles",
      summary: "The microcontrollers inside large chips and what they run.",
      lessons: [
        {
          slug: "gpu-microcontrollers",
          title: "Embedded Microcontrollers in GPUs and SoCs",
          summary: "System management units, security processors and their firmware.",
          objectives: [
            "List common on-die microcontrollers and their responsibilities",
            "Explain host-to-firmware mailbox interfaces",
            "Describe firmware update and versioning constraints",
          ],
          estMinutes: 18,
        },
        {
          slug: "power-thermal-management",
          title: "Power, Clock and Thermal Management",
          summary: "DVFS, power gating, telemetry and thermal throttling loops.",
          objectives: [
            "Explain DVFS and voltage-frequency curves",
            "Design a thermal control loop with sensors and limits",
            "Describe power gating and its latency trade-offs",
          ],
          estMinutes: 20,
        },
        {
          slug: "firmware-signing-and-security",
          title: "Firmware Loading, Signing and Security",
          summary: "Authenticated loading, anti-rollback and attestation.",
          objectives: [
            "Describe a secure firmware loading flow",
            "Implement anti-rollback with fuses or counters",
            "Explain measured boot and attestation",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "silicon-bringup",
      title: "Silicon Validation and Bring-Up",
      summary: "Taking new silicon from first power-on to production.",
      lessons: [
        {
          slug: "pre-silicon-validation",
          title: "Pre-Silicon Validation: Simulation, Emulation and FPGA",
          summary: "Running firmware before chips exist.",
          objectives: [
            "Compare RTL simulation, emulation and FPGA prototyping",
            "Structure firmware to run on models and real silicon",
            "Plan a pre-silicon test strategy",
          ],
          estMinutes: 18,
        },
        {
          slug: "post-silicon-bringup",
          title: "Post-Silicon Bring-Up",
          summary: "First power-on, debug access, and the order of bring-up.",
          objectives: [
            "Plan a bring-up sequence from power rails to peripherals",
            "Use JTAG and scan dumps when nothing boots",
            "Triage silicon bugs vs firmware bugs and document errata",
          ],
          estMinutes: 20,
        },
        {
          slug: "dft-fuses-production",
          title: "DFT, Fuses and Production Test",
          summary: "Scan, BIST, eFuses and firmware's role on the production line.",
          objectives: [
            "Explain scan chains, BIST and their firmware hooks",
            "Describe eFuse programming and its irreversibility",
            "Design firmware support for factory test and calibration",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "gpu-compute-performance",
      title: "GPU Compute, Memory and Performance",
      summary: "The GPU itself: SIMT execution, the memory hierarchy, CUDA fundamentals, performance analysis and recovery.",
      lessons: [
        {
          slug: "gpu-simt-and-occupancy",
          title: "SIMT Execution, Warps and Occupancy",
          summary: "How a streaming multiprocessor schedules warps, what divergence costs, and how to calculate occupancy.",
          objectives: [
            "Contrast SIMT with SIMD and explain warp execution and divergence",
            "Explain how warp schedulers hide latency",
            "Calculate occupancy from registers, shared memory and block size",
            "Use Little's law to estimate how much parallelism a kernel needs",
          ],
          estMinutes: 26,
        },
        {
          slug: "gpu-memory-hierarchy",
          title: "The GPU Memory Hierarchy and CUDA Fundamentals",
          summary: "Global, shared, local and constant memory; coalescing, bank conflicts and unified memory, with CUDA examples.",
          objectives: [
            "Write and launch a simple CUDA kernel and explain the thread hierarchy",
            "Explain coalescing and compute the transactions for an access pattern",
            "Explain shared-memory bank conflicts and how padding removes them",
            "Describe unified memory, page migration and its costs",
          ],
          estMinutes: 26,
        },
        {
          slug: "gpu-performance-analysis",
          title: "GPU Performance Analysis: Roofline, Bandwidth and Interconnects",
          summary: "Find the bottleneck: arithmetic intensity, the roofline model, PCIe and NVLink arithmetic, and profiler metrics.",
          objectives: [
            "Compute arithmetic intensity and place a kernel on a roofline",
            "Calculate PCIe and memory transfer times and decide what to overlap",
            "Identify compute-, memory- and latency-bound kernels from profiler metrics",
            "Explain launch overhead, streams and overlap of copy and compute",
          ],
          estMinutes: 24,
        },
        {
          slug: "gpu-sync-and-recovery",
          title: "CPU–GPU Synchronisation, Error Handling and Recovery",
          summary: "Fences, semaphores, PCIe ordering, write-combining, and how a GPU stack detects, contains and recovers from faults.",
          objectives: [
            "Explain PCIe posted-write ordering and why doorbells need barriers",
            "Describe fences, timeline semaphores and dma_fence in Linux",
            "Explain hang detection, engine reset and full-GPU recovery",
            "Classify GPU errors (page faults, ECC, Xid-style reports) and their containment",
          ],
          estMinutes: 24,
        },
      ],
    },
  ],
};
