## Why firmware engineers need the big picture

A modern GPU is not one processor. It is a large array of **shader cores** surrounded by fixed-function
engines, memory controllers and a handful of **embedded microcontrollers** that schedule work, manage
power and enforce security. GPU firmware runs on those microcontrollers, so you need to know what they
control and what they talk to.

## The major blocks

```
           host (PCIe / SoC interconnect)
                     │
        ┌────────────┴─────────────┐
        │ Host interface + DMA/copy engines │
        └────────────┬─────────────┘
          command processors / schedulers  ◀── firmware
                     │
   ┌─────────────────┼──────────────────┐
   │ shader cores (SMs / CUs) × N        │  fixed function:
   │  warp schedulers, register file,    │  raster, texture, ROP,
   │  ALUs, tensor/matrix units, L1/LDS  │  video encode/decode, display
   └─────────────────┬──────────────────┘
                L2 cache (shared)
                     │
        memory controllers ── GDDR / HBM / LPDDR
   + power/thermal controller, security processor, display controller   ◀── firmware
```

- **Shader cores** (NVIDIA *SMs*, AMD *CUs*, Arm/Imagination *shader cores*) execute programs written
  in shading and compute languages: vertex, fragment, compute kernels.
- **Fixed-function units**: rasteriser, texture samplers, render output (blending, depth), and dedicated
  media engines (video encode/decode), plus the display engine that scans images out to panels.
- **Memory system**: per-core L1/shared memory, a large shared L2, and wide memory controllers. Bandwidth,
  not arithmetic, is often the limit.
- **Copy/DMA engines** move data between system memory and GPU memory without using shader time.

## SIMT execution and occupancy

GPUs run **SIMT** (single instruction, multiple threads): threads are grouped into **warps** (NVIDIA, 32
threads) or **wavefronts** (AMD, 32 or 64) that execute the same instruction in lockstep on different
data.

- **Divergence**: if threads in a warp take different branches, the paths run one after the other with
  some lanes masked off. Branchy code wastes lanes.
- **Latency hiding**: a memory access takes hundreds of cycles. Instead of caches and out-of-order
  execution, the GPU keeps **many warps resident** and switches to a ready warp every cycle.
- **Occupancy** is how many warps can be resident on a core at once. It is limited by registers per
  thread, shared memory per block and hardware slots. More occupancy generally means better latency hiding,
  up to a point.

You won't write shaders as a GPU firmware engineer, but scheduling, power and performance telemetry
are all expressed in these terms.

**Going deeper:** [SIMT Execution, Warps and Occupancy](/lessons/gpu-simt-and-occupancy) works through divergence, latency hiding with Little's law, and how to calculate occupancy from registers and shared memory.

## The control processors: where firmware lives

Several small CPUs (often RISC-V or proprietary cores, sometimes Arm Cortex-M/R) run firmware inside
the GPU:

| Role | What its firmware does |
|---|---|
| **Command processor / scheduler** | fetches commands from ring buffers in memory, resolves dependencies, dispatches work to engines, handles context switches and preemption |
| **GPU system processor** (on some designs) | takes over driver tasks: initialisation, resource management, a host message interface |
| **Power and thermal controller** | DVFS, power capping, fan control, telemetry, throttling |
| **Security processor** | secure boot of the other firmware, key management, content protection, attestation |
| **Display / media microcontrollers** | mode setting, panel power sequencing, codec scheduling |

These cores boot from on-die ROM, then load **signed firmware images** usually provided by the host
driver. They communicate with the driver through **mailboxes, doorbell registers and shared-memory
queues**.

## The firmware engineer's view

- Firmware sits between the driver's high-level requests and the hardware's rules: power sequencing,
  register programming order, error recovery.
- Bugs can hang the whole GPU, so watchdogs, engine reset and recovery paths are core features, not
  extras.
- Pre-silicon, firmware is developed against simulators and emulators long before chips exist. Post-silicon
  bring-up is where it meets reality.

## References

- NVIDIA, *CUDA C++ Programming Guide*, chapter "Hardware Implementation" (SIMT architecture, hardware multithreading).
- Linux kernel `Documentation/gpu/amdgpu/driver-core.rst` (IP blocks and the graphics, compute, RLC and SMU microcontrollers).
- AMD, *RDNA 3 Instruction Set Architecture Reference Guide* (wave execution, scalar and vector units).
