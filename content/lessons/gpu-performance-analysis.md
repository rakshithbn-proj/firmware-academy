## The idea

Before optimising a GPU kernel, decide what limits it. There are three answers, and each has different
fixes:

- **Compute-bound**: the arithmetic pipes are saturated. Fixes: tensor cores, lower precision, fewer
  instructions.
- **Memory-bandwidth-bound**: DRAM (or L2) bandwidth is saturated. Fixes: less traffic, through reuse
  in shared memory, kernel fusion, smaller data types and better coalescing.
- **Latency-bound**: neither is saturated, because too few warps or too little parallelism leave the
  machine waiting. Fixes: more parallelism, occupancy, instruction-level parallelism, fewer
  synchronisations.

One level up, the whole application can be bound by **host–device transfers** or **launch overhead**,
with the GPU idle most of the time. The profiler timeline shows this before any kernel metric does.

## Why it matters

"This kernel is slow, what do you do?" is a standard question for NVIDIA, AMD and Qualcomm GPU roles,
and for anyone putting inference on an embedded SoC. A strong candidate does arithmetic before
reaching for the profiler. A weak one lists optimisations at random. The same back-of-envelope method,
work ÷ rate for each resource, applies to DMA engines, NPUs and network links.

## The roofline model

**Arithmetic intensity** *I* = FLOPs ÷ bytes moved to and from DRAM. A kernel's attainable throughput is
the lower of the compute roof and the bandwidth slope:

```c
struct gpu { double peak_flops; double mem_bw; };          // FLOP/s, bytes/s

// Roofline: attainable = min(peak compute, intensity x bandwidth).
double attainable(struct gpu g, double flops, double bytes) {
    double intensity = flops / bytes;                       // FLOP per byte of DRAM traffic
    double mem_bound = intensity * g.mem_bw;
    return mem_bound < g.peak_flops ? mem_bound : g.peak_flops;
}

double ridge_point(struct gpu g) { return g.peak_flops / g.mem_bw; }

// Lower bound on kernel time: whichever of compute and traffic takes longer.
double min_time_s(struct gpu g, double flops, double bytes) {
    double t_compute = flops / g.peak_flops, t_memory = bytes / g.mem_bw;
    return t_compute > t_memory ? t_compute : t_memory;
}
```

With NVIDIA's published A100 40GB SXM figures (19.5 TFLOP/s FP32 without tensor cores, 1,555 GB/s
HBM2), the program printed:

```text
ridge point: 12.5 FLOP/byte
saxpy: intensity 0.167, attainable 259 GFLOP/s (1.3% of peak), min time 0.518 ms
sgemm 4096: intensity 683, min time 7.05 ms (compute bound)
```

- **SAXPY** (`y = a·x + y`) does 2 FLOPs per element and moves 12 bytes (read `x`, read `y`, write `y`).
  Its intensity of 0.167 is far left of the ridge point. It can never use more than about 1.3 % of the
  FP32 units. The only meaningful metric for it is **achieved bandwidth** as a fraction of 1,555 GB/s.
  Fusing it with the next elementwise operation saves a full read and write of `y`.
- **SGEMM** at N = 4096 has an ideal intensity of 683 if each matrix moved once. That is only true if the
  kernel tiles through shared memory and registers. A naive GEMM rereads operands and falls back down the
  slope. Tiling is how a kernel moves right on the roofline.

The ridge point keeps rising generation after generation, because compute grows faster than memory
bandwidth. That is why fusion, reuse and lower-precision formats dominate modern kernel work. With
tensor cores the compute roof is an order of magnitude higher, so even more kernels become memory-bound.

Real rooflines have several ceilings: L2 and L1 bandwidth slopes, and lower compute roofs without FMA
or without tensor cores. Nsight Compute draws a hierarchical roofline from measured counters.

## Interconnect arithmetic

```c
// PCIe: lanes x transfer rate x encoding efficiency / 8 bits, per direction.
double pcie_bytes_per_s(int lanes, double gtps, double encoding) {
    return lanes * gtps * 1e9 * encoding / 8.0;
}
```

```text
PCIe Gen4 x16: 31.5 GB/s, Gen5 x16: 63.0 GB/s per direction (raw)
saxpy inputs over Gen4 at 25 GB/s achieved: 21.5 ms vs kernel 0.518 ms
```

Gen3 and later use 128b/130b encoding. Protocol overhead (TLP headers, flow control) brings achievable
throughput to roughly 80 % of raw, and pageable host memory lowers it further. The comparison is the
real lesson: copying SAXPY's inputs across PCIe takes **40× longer** than the kernel. Moving data to the
GPU for one cheap, memory-bound kernel is a loss. Keep data resident and chain kernels on the device.

| Link | Bandwidth (published) | Use |
|---|---|---|
| PCIe Gen4 x16 | 31.5 GB/s per direction | host ↔ GPU, A100 PCIe |
| PCIe Gen5 x16 | 63 GB/s per direction | host ↔ GPU, H100 PCIe |
| NVLink 3 (A100) | 600 GB/s total, both directions, 12 links | GPU ↔ GPU |
| NVLink 4 (H100 SXM) | 900 GB/s total, 18 links | GPU ↔ GPU |
| HBM2 / HBM3 (A100 40GB / H100 SXM) | 1,555 GB/s / 3.35 TB/s | GPU ↔ its own memory |

Note the units: NVLink figures are usually totals for both directions, and PCIe figures per direction.
Mixing them up is a common interview error.

## Overlapping copies and compute

When transfers are unavoidable, split the work into chunks and use **streams**, so that the copy engines
and the SMs work at the same time:

```cuda
// Split the buffer into chunks; each stream copies in, computes and copies out its chunk,
// so chunk k's kernel overlaps chunk k+1's upload and chunk k-1's download.
int pipeline(float *host, int n, int nstreams) {
    const int chunk = n / nstreams;                  // assume n divisible, for brevity
    float *dev;
    cudaStream_t s[8];
    CUDA_CHECK(cudaMalloc(&dev, n * sizeof(float)));
    for (int k = 0; k < nstreams; k++) CUDA_CHECK(cudaStreamCreate(&s[k]));

    for (int k = 0; k < nstreams; k++) {
        float *h = host + k * chunk, *d = dev + k * chunk;
        CUDA_CHECK(cudaMemcpyAsync(d, h, chunk * sizeof(float), cudaMemcpyHostToDevice, s[k]));
        scale<<<256, 256, 0, s[k]>>>(d, chunk, 2.0f);
        CUDA_CHECK(cudaGetLastError());
        CUDA_CHECK(cudaMemcpyAsync(h, d, chunk * sizeof(float), cudaMemcpyDeviceToHost, s[k]));
    }
    CUDA_CHECK(cudaDeviceSynchronize());
    for (int k = 0; k < nstreams; k++) CUDA_CHECK(cudaStreamDestroy(s[k]));
    CUDA_CHECK(cudaFree(dev));
    return 0;
}
```

The host buffer comes from `cudaMallocHost` (pinned). Asynchronous copies from pageable memory are
staged and do not overlap. The kernel is a grid-stride loop, so a fixed grid of 256 × 256 threads covers
any chunk. `CUDA_CHECK` is the macro from the memory-hierarchy lesson. Compiled for `sm_80`
(`ptxas`: 10 registers for `scale`), not run.

How much does it help? Take 256 MB with transfers at 25 GB/s (10.2 ms each way) and a kernel time of
0.33 ms (512 MB of traffic at 1,555 GB/s). With separate copy engines for each direction, *N* chunks take
about *d* + (*h* + *k*)/*N*:

| | Time |
|---|---|
| Serial: upload, kernel, download | 10.2 + 0.33 + 10.2 ≈ **20.8 ms** |
| 4 streams | 10.2 + (10.2 + 0.33)/4 ≈ **12.8 ms** |
| 8 streams | ≈ **11.5 ms** |
| Floor (slowest stage) | **10.2 ms** |

Overlap hides the faster stages behind the slowest one. It cannot beat the slowest. Here that is PCIe, so
keeping data on the GPU beats any amount of stream tuning.

**Launch overhead.** Each kernel launch costs on the order of microseconds of CPU and GPU front-end
time. A chain of thousands of tiny kernels, which is typical of small-batch inference, is
launch-bound with the SMs mostly idle. Fixes: fuse kernels, use **CUDA Graphs** to submit a captured
sequence with one launch, or use persistent kernels.

## Reading the profiler

Use **Nsight Systems** first, for the timeline: CPU threads, API calls, copies, kernels and gaps. It
answers "is the GPU even busy?". Then use **Nsight Compute** on the kernels that matter:

| Symptom (Nsight Compute) | Likely bound | Next step |
|---|---|---|
| "Speed of Light" memory throughput near 80–90 %, SM throughput low | DRAM bandwidth | cut traffic: fuse, tile, compress types; check sectors per request |
| SM throughput high, a pipe (FMA, tensor) near peak | compute | tensor cores, lower precision, algorithmic savings |
| Both low; warp stalls dominated by *long scoreboard* | latency on global memory | more warps or ILP, prefetch into shared memory |
| Both low; stalls on *barrier* or *membar* | synchronisation | restructure, reduce `__syncthreads()` |
| Small grid: fewer blocks than SMs × blocks per SM | not enough parallelism | larger problem per launch, split-K, streams |

Make one change at a time, re-measure, and compare against the roofline bound rather than against the
previous version. A 2× speedup on a kernel already at 85 % of the memory roof is impossible, while a
kernel at 15 % has headroom.

## Debug this

*Scenario: an image-processing pipeline runs 40 small kernels per frame on a 1080p image. GPU
utilisation in `nvidia-smi` shows 35 %. Every kernel individually reaches 70–80 % of memory bandwidth in
Nsight Compute, yet the frame takes 9 ms against a budget of 5 ms.*

Diagnosis: per-kernel efficiency is fine; the problem is between kernels. A 1080p RGBA float image is
about 33 MB. If each of 40 kernels reads and writes it, that is roughly 2.65 GB of traffic per frame,
about 1.7 ms at 1,555 GB/s. The remaining time goes to launch gaps and synchronisation, which Nsight
Systems shows as white space on the GPU row (`nvidia-smi` utilisation only says *a* kernel was running
during the sample period). Fixes, in order: fuse the elementwise stages so the image is read once
(cutting both traffic and launches); capture the per-frame sequence in a CUDA Graph; remove any
`cudaDeviceSynchronize()` or host round trips mid-frame.

## Interview answer

> **"A kernel is slower than expected. How do you approach it?"**
> "First arithmetic: count FLOPs and the minimum DRAM bytes, compute intensity, and compare it with the
> GPU's ridge point. On an A100 that's about 12.5 FLOP per byte in FP32. That tells me which roof bounds
> the kernel and the best possible time. Then Nsight Systems, to check the GPU is actually busy and not
> waiting on PCIe copies, launches or host syncs. Then Nsight Compute on the hot kernel: if memory
> throughput is near peak, I reduce traffic with fusion, tiling and smaller types, and check coalescing.
> If neither compute nor memory is near peak, it's latency, so I look at stall reasons, occupancy and
> parallelism. I change one thing at a time and track the fraction of the roofline bound, so I know when
> to stop."

## References

- S. Williams, A. Waterman, D. Patterson, "Roofline: An Insightful Visual Performance Model for
  Multicore Architectures", *Communications of the ACM* 52(4), 2009.
- NVIDIA, *A100 Tensor Core GPU Architecture* whitepaper (2020) and *H100 Tensor Core GPU Architecture*
  whitepaper (2022): peak throughput, HBM and NVLink figures.
- NVIDIA, *CUDA C++ Best Practices Guide*: "Data Transfer Between Host and Device", "Asynchronous and
  Overlapping Transfers with Computation".
- NVIDIA, *CUDA C++ Programming Guide*: "Streams", "CUDA Graphs".
- NVIDIA, *Nsight Compute* documentation: "Speed of Light", roofline charts and warp stall reasons;
  *Nsight Systems* user guide.
- PCI-SIG, *PCI Express Base Specification*, Revisions 4.0 and 5.0 (signalling rates and 128b/130b
  encoding).
