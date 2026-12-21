## The idea

GPU performance is mostly about moving data. The hierarchy, from fastest and smallest to slowest and
largest:

| Space | Scope | Lives in | Latency (order of magnitude) | Notes |
|---|---|---|---|---|
| Registers | thread | SM register file (256 KB per SM on Ampere/Hopper) | ~1 cycle | spills go to *local* memory |
| Shared memory | block | on-SM SRAM, carved from the L1 | ~20–30 cycles | programmer-managed; banked |
| L1 / texture cache | SM | same SRAM as shared memory | ~30 cycles | caches global loads |
| Constant memory | grid, read-only | DRAM, with a per-SM constant cache | cache hit ≈ register when all lanes read the same address | broadcast; serialises when lanes differ |
| L2 cache | whole GPU | on-die, tens of MB | ~200 cycles | point of coherence for the GPU |
| Global memory | whole GPU (and host, via mapping) | HBM or GDDR | ~400–800 cycles | where `cudaMalloc` memory lives |
| Local memory | thread (private) | global memory, cached | like global | register spills, large per-thread arrays |

Latency figures vary by generation. Treat them as orders of magnitude and measure on the target. The
hierarchy itself, and the rules below, hold across NVIDIA generations, and broadly for AMD too (LDS
corresponds to shared memory, and wavefronts to warps).

## Why it matters

Most real kernels are **memory-bound**. The difference between a coalesced and an uncoalesced access
pattern, or between a conflicted and a padded shared-memory tile, is often 2–8×. That is more than any
arithmetic trick. NVIDIA GPU systems interviews expect you to reason about transactions per warp. GPU
driver and firmware engineers meet the same ideas in copy engines, page sizes and memory-controller
telemetry.

## CUDA in one kernel

```cuda
__global__ void saxpy(int n, float a, const float *x, float *y) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;   // global thread index
    if (i < n)                                       // the last block may be partial
        y[i] = a * x[i] + y[i];                      // lane k touches element base+k: coalesced
}
```

The host side, with error checking. `kernel<<<blocks, threads>>>` is asynchronous, so errors arrive
later:

```cuda
#define CUDA_CHECK(call) do {                                              \
    cudaError_t err_ = (call);                                             \
    if (err_ != cudaSuccess) {                                             \
        fprintf(stderr, "%s:%d: %s\n", __FILE__, __LINE__,                 \
                cudaGetErrorString(err_));                                 \
        return 1;                                                          \
    }                                                                      \
} while (0)
```

```cuda
int run_saxpy(int n) {
    float *x, *y;
    CUDA_CHECK(cudaMallocManaged(&x, n * sizeof(float)));   // unified memory: one pointer for CPU and GPU
    CUDA_CHECK(cudaMallocManaged(&y, n * sizeof(float)));
    for (int i = 0; i < n; i++) { x[i] = 1.0f; y[i] = 2.0f; }   // pages are on the CPU now

    int threads = 256;
    int blocks = (n + threads - 1) / threads;                // round up to cover every element
    saxpy<<<blocks, threads>>>(n, 3.0f, x, y);              // asynchronous: returns immediately
    CUDA_CHECK(cudaGetLastError());                         // launch configuration errors
    CUDA_CHECK(cudaDeviceSynchronize());                    // wait; reports faults inside the kernel

    printf("y[0] = %f\n", y[0]);                            // 5.0; pages migrate back on CPU access
    CUDA_CHECK(cudaFree(x));
    CUDA_CHECK(cudaFree(y));
    return 0;
}
```

**Verification note:** every CUDA example in this lesson was compiled. The device code went through clang
18 for `sm_80` and NVIDIA `ptxas` 12.9, and the host code through clang. None of it was run, because the
build environment has no GPU. The coalescing and bank-conflict figures below come from a host program
that counts sectors and banks.

## Coalescing

The load/store unit merges the 32 addresses of a warp into the fewest 32-byte **sectors** (grouped into
128-byte cache lines). One warp loading consecutive `float`s touches 128 bytes, which is 4 sectors: full
efficiency. With a stride:

```cuda
__global__ void strided_copy(const float *in, float *out, int stride) {
    int i = (blockIdx.x * blockDim.x + threadIdx.x) * stride;
    out[i] = in[i];          // stride 1: 4 sectors per warp; stride >= 8: 32 sectors per warp
}
```

| Stride (floats) | Sectors per warp | Useful bytes ÷ fetched bytes |
|---|---|---|
| 1 | 4 | 100 % |
| 2 | 8 | 50 % |
| 4 | 16 | 25 % |
| ≥ 8 | 32 | 12.5 % |

Array-of-structs layouts are strided accesses in disguise, which is why GPU code prefers struct-of-arrays
(see [Cache-Aware Programming and False Sharing](/lessons/cache-aware-programming)). Alignment matters too: a warp access that starts mid-sector touches
one extra sector.

## Shared memory and bank conflicts

Shared memory has **32 banks**, each 4 bytes wide. Address *a* lives in bank (*a* ÷ 4) mod 32. A warp's
access completes in one pass if each lane uses a different bank, or all lanes read the same word
(broadcast). If *k* lanes hit different words in one bank, it takes *k* passes.

The classic case is a tiled transpose: read rows from global memory (coalesced), write them into a tile,
then read the tile by **columns** so the global write is also coalesced. With `float tile[32][32]`,
column *c* of every row is in the same bank: a **32-way conflict**. One column of padding moves each row
one bank further:

```cuda
#define TILE 32
__global__ void transpose(const float *in, float *out, int width, int height) {
    __shared__ float tile[TILE][TILE + 1];            // +1 column of padding: no bank conflicts
    int x = blockIdx.x * TILE + threadIdx.x;
    int y = blockIdx.y * TILE + threadIdx.y;
    if (x < width && y < height)
        tile[threadIdx.y][threadIdx.x] = in[y * width + x];      // coalesced read of a row
    __syncthreads();
    x = blockIdx.y * TILE + threadIdx.x;                          // swap block coordinates
    y = blockIdx.x * TILE + threadIdx.y;
    if (x < height && y < width)
        out[y * height + x] = tile[threadIdx.x][threadIdx.y];    // coalesced write; column read of tile
}
```

`ptxas` reports 4,224 bytes of shared memory for this kernel, which is 32 × 33 × 4: the padding costs 3 %
more space and removes all conflicts. Launch it with `dim3 block(32, 32)` and a grid that covers the
matrix in tiles.

## Unified memory

`cudaMallocManaged` returns one pointer valid on CPU and GPU. Pages migrate on demand: a GPU access to a
CPU-resident page raises a **GPU page fault**. The driver migrates the page and replays the access (see
[GPU Memory: VRAM, GPU MMU and Page Tables](/lessons/gpu-memory-management)).

- Convenient, but first-touch faults inside a kernel are slow: each fault stalls warps, and migration
  happens at page or larger granularity. Use `cudaMemPrefetchAsync()` to move data before the kernel
  runs, and `cudaMemAdvise()` to declare read-mostly or preferred-location hints.
- On systems with hardware coherence between CPU and GPU (NVLink-C2C on Grace Hopper, or HMM with
  ATS/PASID on suitable platforms), the GPU can access system memory directly, and even plain `malloc`
  memory.
- For streaming pipelines, explicit `cudaMemcpyAsync` from **pinned** host memory
  (`cudaMallocHost`) is still the most predictable choice. Pageable memory needs an extra staging copy,
  and the DMA engine needs pinned pages.

## Debug this

*Scenario: a kernel computing per-pixel statistics over a `struct pixel { float r, g, b, a; float stats[12]; }`
array reaches 18 % of peak memory bandwidth. Nsight Compute's memory workload analysis shows about 32
sectors per request on the load of `r`, where 4 would be ideal.*

Diagnosis: each `pixel` is 64 bytes, so reading `p[i].r` across a warp is a stride-16-float access. That
is 32 sectors per warp for 128 useful bytes, 12.5 % efficiency, which matches the profile. Fixes:
convert to struct-of-arrays (`float *r, *g, *b, *a`); or, if the kernel needs the whole struct, have
each thread load it with `float4` vector loads; or stage tiles through shared memory. Re-measure sector
efficiency and achieved bandwidth.

## Interview answer

> **"What is memory coalescing, and how do you get it?"**
> "The memory system serves a warp's loads in 32-byte sectors. If the 32 lanes read 32 consecutive
> 4-byte words, that's 128 bytes in 4 sectors, so every fetched byte is used. If each lane strides by 8 or
> more floats, every lane needs its own sector: 32 sectors for 128 useful bytes, an eighth of the
> bandwidth. So I make lane k touch element base + k: struct-of-arrays rather than array-of-structs,
> aligned bases, and vector loads where each thread needs several values. When an algorithm inherently
> reads columns, like a transpose, I stage through shared memory and pad the tile to 33 columns to avoid
> 32-way bank conflicts. I confirm with Nsight Compute's sectors-per-request and achieved bandwidth."

## References

- NVIDIA, *CUDA C++ Programming Guide*: "Memory Hierarchy", "Device Memory Accesses", "Shared Memory",
  "Unified Memory Programming".
- NVIDIA, *CUDA C++ Best Practices Guide*: "Coalesced Access to Global Memory", "Shared Memory and
  Memory Banks".
- M. Harris, "An Efficient Matrix Transpose in CUDA C/C++", NVIDIA Technical Blog (2013).
- NVIDIA, *Nsight Compute* documentation: memory workload analysis metrics.
