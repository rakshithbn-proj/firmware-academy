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

### Sizing the machine on the back of an envelope

Three numbers describe a GPU well enough for a design review. For a hypothetical part with 60 compute
units of 64 FP32 lanes at 2.0 GHz and a 256-bit GDDR6 interface at 16 Gb/s per pin:

```text
peak compute   = 60 CUs × 64 lanes × 2 FLOP (fused multiply-add) × 2.0 GHz = 15.36 TFLOP/s
peak bandwidth = 256 bits / 8 × 16 Gb/s                                    = 512 GB/s
balance point  = 15.36e12 / 512e9                                          = 30 FLOP per byte
```

A kernel that does fewer than about 30 floating-point operations per byte it moves from DRAM is
limited by memory, not arithmetic, which is most kernels. That is why caches, compression and
memory clocks matter as much as shader count, and why power firmware that lowers the memory clock
can slow a "compute" workload. The model behind the balance point, the roofline, is in
[GPU Performance Analysis: Roofline, Bandwidth and Interconnects](/lessons/gpu-performance-analysis#the-roofline-model).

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

## Following one kernel launch through the blocks

Where each block and each firmware role comes in, for a single compute dispatch:

| Step | What happens | Who does it |
|---|---|---|
| 1 | The application enqueues a dispatch; the user-mode driver writes the command packets into a ring buffer in memory | host software |
| 2 | The driver updates the ring's write pointer and rings a **doorbell** register | host kernel driver |
| 3 | The command processor sees the doorbell, fetches packets from memory, and checks dependencies (waits on fences or semaphores) | **command-processor firmware** |
| 4 | The scheduler picks the queue to run, by priority and time slice, and may preempt another context | **scheduler firmware** |
| 5 | The dispatcher splits the grid into workgroups and places each on a compute unit with enough free registers and shared memory | hardware dispatcher, configured by firmware |
| 6 | Warps run; memory requests go through L1, L2 and the memory controller; page faults go to the MMU and may need the driver | hardware (faults: firmware and driver) |
| 7 | When the last workgroup finishes, the command processor writes a fence value to memory and raises an interrupt | **command-processor firmware** |
| 8 | Throughout, the power controller adjusts clocks and voltage from activity and temperature telemetry | **power-management firmware** |

Every firmware step is also a place where a GPU can hang, which is why every one has a timeout and a
reset path. Ring buffers, doorbells and fences are covered in
[Command Submission and Scheduling](/lessons/gpu-command-submission#ring-buffers), and the host
interfaces to these microcontrollers in
[Embedded Microcontrollers in GPUs and SoCs](/lessons/gpu-microcontrollers#host-to-firmware-interfaces).

## The firmware engineer's view

- Firmware sits between the driver's high-level requests and the hardware's rules: power sequencing,
  register programming order, error recovery.
- Bugs can hang the whole GPU, so watchdogs, engine reset and recovery paths are core features, not
  extras.
- Pre-silicon, firmware is developed against simulators and emulators long before chips exist. Post-silicon
  bring-up is where it meets reality.

## Debug this

> After the system resumes from suspend (S3), the first job submitted to the GPU times out. The
> driver's reset then succeeds and everything works until the next suspend.

1. **Locate the stall in the launch path.** The ring's write pointer has advanced (the driver did step
   2), but the command processor's read pointer has not moved since resume. Nothing fetched the
   commands, so the problem is at step 3, not in the shader work.
2. **Is the command processor running at all?** Its status or heartbeat register reads zero and does not
   change. During S3 the GPU's power was removed, and with it the microcontroller's instruction memory.
   The firmware was loaded at boot, not on resume.
3. **Why the reset "fixes" it.** The recovery path reloads and re-authenticates all firmware images,
   which the resume path skipped. Recovery hides the bug, at the cost of a timeout on every resume.
4. **Fix.** On resume, run the same firmware-load sequence as at boot (security processor first, then
   the images it verifies), and wait for each microcontroller's "ready" handshake before re-enabling
   submission. Add a resume test to CI that submits work immediately after resume.

## Interview answer

> **"Describe a GPU's architecture from a firmware engineer's point of view."**
>
> A GPU is a large array of SIMT shader cores, grouped into compute units that run warps of 32 or 64
> threads in lockstep and hide memory latency by switching between many resident warps, plus fixed-function
> engines, a shared L2 and wide memory controllers. Around that sit several embedded microcontrollers
> that run firmware: the command processor and scheduler, which fetch work from ring buffers, resolve
> dependencies and preempt contexts; the power and thermal controller; the security processor, which
> authenticates the other images; and display and media controllers. Firmware owns sequencing, scheduling
> policy, power and recovery. On sizing, I can estimate peak compute, bandwidth and the balance point,
> and I expect most workloads to be memory-bound.


## References

- NVIDIA, *CUDA C++ Programming Guide*, chapter "Hardware Implementation" (SIMT architecture, hardware multithreading).
- Linux kernel `Documentation/gpu/amdgpu/driver-core.rst` (IP blocks and the graphics, compute, RLC and SMU microcontrollers).
- AMD, *RDNA 3 Instruction Set Architecture Reference Guide* (wave execution, scalar and vector units).