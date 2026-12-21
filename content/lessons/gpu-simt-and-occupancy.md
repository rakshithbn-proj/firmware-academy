## The idea

A GPU is built for **throughput**, not latency. Instead of making one thread fast with big caches and
out-of-order execution, it keeps tens of thousands of threads resident and switches between them every
cycle, so that while some wait for memory, others compute.

The unit of execution is the **warp** (NVIDIA, 32 threads) or **wavefront** (AMD: 64 on GCN/CDNA,
32 or 64 on RDNA). A warp issues one instruction at a time for all its lanes. That is **SIMT**: single
instruction, multiple threads.

| | SIMD (CPU vector unit, e.g. Arm Neon/SVE) | SIMT (GPU warp) |
|---|---|---|
| Programming model | one thread operates on a vector register | each thread is written as scalar code with its own registers |
| Branches | the programmer or compiler builds masks | hardware masks lanes automatically on divergence |
| Width | fixed by the ISA (128-bit Neon) or vector-length agnostic (SVE) | 32 lanes, hidden from source code |
| Memory | contiguous vector loads | each lane computes its own address; hardware coalesces |

## Why it matters

NVIDIA and AMD GPU systems interviews start here, because everything else follows from it: why launch
configuration matters, why memory access patterns dominate, what the command processor's scheduler is
juggling, and what "GPU utilisation" really measures. Firmware engineers need the same vocabulary for
power and telemetry: an SM that is "busy" but stalled on memory draws different power from one issuing
tensor instructions.

**Background:** the blocks of a GPU and where firmware runs are introduced in [GPU Architecture for Firmware Engineers](/lessons/gpu-architecture-overview). This lesson assumes that picture and goes into the execution model.

## The hardware hierarchy

```text
GPU ── GPCs / shader engines ── SMs (NVIDIA) / CUs (AMD)
SM ── 4 processing blocks, each with: warp scheduler + dispatch, register file slice,
      integer/FP32 units, tensor core, load/store units
   ── shared L1 data cache / shared memory, texture units
GPU-wide ── L2 cache ── memory controllers ── HBM / GDDR
```

An NVIDIA A100 has 108 SMs enabled, and each SM can hold up to 64 warps (2,048 threads). That is more
than 220,000 resident threads. Software sees a **grid** of **blocks** (CTAs) of threads. The hardware
places whole blocks on SMs; a block never spans SMs, and its threads can share **shared memory** and
synchronise with `__syncthreads()`. Blocks in a grid must be independent: their order is not specified.

## Divergence

```cuda
__global__ void diverge(float *x) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (threadIdx.x % 2 == 0)        // even and odd lanes of the same warp take different paths:
        x[i] = sinf(x[i]);           // the warp runs this with odd lanes masked off...
    else
        x[i] = cosf(x[i]);           // ...then this with even lanes masked off
}
```

Every warp here executes both paths, with half its lanes idle each time: half the throughput. Branching
on `threadIdx.x / 32`, so that whole warps agree, costs nothing extra. Since Volta, threads have
**independent thread scheduling**: each has its own program counter, so divergent paths can interleave and
intra-warp locks don't deadlock. The cost model is the same, though, and code that assumed implicit warp
lockstep must now use `__syncwarp()` or the `_sync` intrinsics.

Warps can exchange registers directly with shuffles. A warp reduction needs no shared memory:

```cuda
__device__ float warp_sum(float v) {
    for (int offset = 16; offset > 0; offset >>= 1)
        v += __shfl_down_sync(0xffffffffu, v, offset);   // register-to-register, no shared memory
    return v;                                            // lane 0 holds the warp's total
}
```

In the PTX that clang generated for `sm_80`, this became five `shfl.sync.down.b32` instructions.

## Latency hiding and Little's law

Each scheduler picks a **ready** warp every cycle. A warp waiting on a load, or on the result of a
previous instruction, is skipped. To keep the machine busy you need enough independent work in flight.
**Little's law**: *work in flight = latency × throughput*.

A worked estimate for memory bandwidth on an A100-class part, with round numbers:

- Target bandwidth about 1.5 TB/s, memory latency about 500 ns, so **about 750 KB must be in flight** at
  all times.
- Spread over 108 SMs that is about 7 KB per SM: roughly 1,700 outstanding 4-byte loads per SM.
- An SM holds at most 2,048 threads. With one outstanding load each, it barely gets there.

That is why memory-bound kernels want high **occupancy**, or **more bytes in flight per thread** (vector
loads such as `float4`, several independent loads per thread, asynchronous copies). Compute-bound
kernels can run well at lower occupancy if each warp has enough independent instructions
(instruction-level parallelism).

## Calculating occupancy

**Occupancy = resident warps ÷ maximum warps per SM.** Three resources limit how many blocks fit on an SM.
For compute capability 8.0 (from the CUDA Programming Guide's compute capability table):

| Resource | Per SM | Per-block demand |
|---|---|---|
| Warp slots | 64 warps, at most 32 blocks | ⌈threads ÷ 32⌉ |
| Registers | 65,536 | registers per thread × 32 per warp, allocated in units of 256 |
| Shared memory | up to 164 KB | the kernel's shared memory + 1 KB reserved per block, in 128-byte units |

The same model as code. It was host-tested with assertions against hand calculations:

```c
unsigned blocks_per_sm(unsigned threads_per_block, unsigned regs_per_thread,
                       unsigned smem_per_block, unsigned *warps) {
    unsigned wpb = (threads_per_block + 31) / 32;                      /* warps per block */
    unsigned by_warps = MAX_WARPS_PER_SM / wpb;
    unsigned regs_per_warp = round_up(regs_per_thread * 32, REG_ALLOC_UNIT);
    unsigned by_regs = regs_per_warp ? (REGS_PER_SM / regs_per_warp) / wpb : MAX_BLOCKS_PER_SM;
    unsigned smem = round_up(smem_per_block + SMEM_RESERVED, SMEM_ALLOC_UNIT);
    unsigned by_smem = SMEM_PER_SM / smem;
    unsigned blocks = min3(by_warps, by_regs, by_smem);
    if (blocks > MAX_BLOCKS_PER_SM) blocks = MAX_BLOCKS_PER_SM;
    *warps = blocks * wpb;
    return blocks;
}
```

Worked examples (256 threads per block = 8 warps):

| Kernel | Registers | Shared memory | Limiter | Blocks/SM | Occupancy |
|---|---|---|---|---|---|
| `block_sum` below | 11 (from `ptxas -v`) | 1,024 B | warp slots | 8 | **100 %** |
| register-heavy | 40 | 0 | registers (1,280 per warp → 51 warps) | 6 | **75 %** |
| register-heavy | 128 | 0 | registers (4,096 per warp → 16 warps) | 2 | **25 %** |
| big tile | 32 | 48 KB | shared memory (49 KB per block) | 3 | **37.5 %** |
| tiny blocks, 32 threads | 16 | 0 | 32-block limit | 32 | **50 %** |

The `block_sum` kernel used for the first row, compiled with clang for `sm_80` and assembled with NVIDIA's
`ptxas` (which reported `Used 11 registers, used 1 barriers, 1024 bytes smem`):

```cuda
// Block-wide sum: each block reduces 256 elements in shared memory.
__global__ void block_sum(const float *in, float *out, int n) {
    __shared__ float s[256];                         // one slot per thread in the block
    int tid = threadIdx.x;
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    s[tid] = (i < n) ? in[i] : 0.0f;
    __syncthreads();                                 // all loads done before anyone reads s[]
    for (int stride = blockDim.x / 2; stride > 0; stride >>= 1) {
        if (tid < stride)                            // contiguous active threads: whole warps retire
            s[tid] += s[tid + stride];
        __syncthreads();
    }
    if (tid == 0)
        out[blockIdx.x] = s[0];
}
```

The model is simplified: it ignores per-block register caps and the configurable split between L1 and
shared memory. Use `cudaOccupancyMaxActiveBlocksPerMultiprocessor()` or Nsight Compute for the
authoritative figure. Writing it yourself is how you learn which knob moves the result. Higher occupancy
is not always faster: more blocks per SM means less shared memory and fewer registers each, and
register spills to local memory can cost more than the occupancy gains.

## Debug this

*Scenario: after adding a debug counter to a memory-bound kernel, its runtime rises by about a third.
Nsight Compute shows achieved occupancy fell from about 96 % to about 71 %. `ptxas -v` shows registers
rose from 32 to 34.*

Diagnosis: at 256 threads per block, 32 registers is 1,024 per warp, so 64 warps fit: 100 %. At 34
registers, 34 × 32 = 1,088, rounded up to 1,280 per warp. That gives 51 warps, which is 6 blocks: 75 %
theoretical occupancy; achieved occupancy always sits a little below theoretical because of tail effects
and launch ramp-up. Since the kernel is memory-bound, losing warps exposed memory latency. Fixes:
`__launch_bounds__(256, 8)` to make the compiler fit in 32 registers, a block size that packs better, or
removing the counter. Then re-measure, because forcing fewer registers can cause spills.

## Interview answer

> **"What limits occupancy, and is higher always better?"**
> "Occupancy is resident warps over the SM's maximum: 64 on Ampere. Three things cap how many blocks fit:
> warp and block slots, registers (registers per thread times 32, allocated in 256-register units out of
> 64K) and shared memory per block. For example, 256-thread blocks at 128 registers per thread fit only
> two blocks, which is 25 %. Occupancy matters because the GPU hides latency by switching warps: by
> Little's law, keeping 1.5 TB/s busy at about 500 ns latency needs about 750 KB in flight. But it isn't
> the goal itself. A compute-bound kernel with good ILP can run fine at 30 %, and forcing registers down
> can cause spills. I'd use ptxas -v and Nsight Compute to see the limiter and the stall reasons before
> changing launch bounds."

## References

- NVIDIA, *CUDA C++ Programming Guide*: "SIMT Architecture", "Hardware Multithreading", and the
  "Compute Capabilities" table (limits used above).
- NVIDIA, *A100 Tensor Core GPU Architecture* whitepaper (SM structure, 108 SMs).
- NVIDIA, *CUDA C++ Best Practices Guide*, "Occupancy" and "Register Pressure".
- AMD, *CDNA 3 Instruction Set Architecture* reference (wavefronts, compute units).
