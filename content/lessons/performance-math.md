## The idea

Most system-design and performance questions come down to a handful of calculations done quickly and
correctly:

1. **Rate × size:** bandwidth, frame rates, bus load, with careful units.
2. **Little's law:** items in a system = arrival rate × time each spends there. It sizes buffers, queue
   depths and outstanding requests.
3. **Queueing:** latency grows as 1/(1 − utilisation), so systems run near 100 % busy have exploding
   delays.
4. **Complexity *and* constants:** big-O decides at scale; constant factors and memory behaviour decide
   at the sizes firmware actually uses.

## Why it matters

Staff interviews at NVIDIA, Qualcomm, Arm and robotics companies expect you to size things on a
whiteboard: "how much buffer does this camera pipeline need?", "can this link carry it?", "why does
latency spike at 90 % load?". Getting a unit wrong (bits or bytes, 10⁹ or 2³⁰) is the most common way
to fail an otherwise good answer. Doing the arithmetic before building is also how real designs avoid
expensive surprises.

## Rate × size, with units

| Quantity | Calculation | Result |
|---|---|---|
| DDR4-3200, one 64-bit channel | 3,200 MT/s × 8 bytes | 25.6 GB/s peak |
| 1080p30 camera, YUV 4:2:2 (2 bytes/pixel) | 1920 × 1080 × 2 × 30 | 124.4 MB/s = 995 Mb/s: too much for gigabit Ethernet uncompressed |
| 4K60, RGB 8-bit | 3840 × 2160 × 3 × 60 | 1.49 GB/s |
| Gigabit Ethernet, 1,500-byte packets | 1500 ÷ (1500 + 14 + 4 + 8 + 12) bytes on the wire | 97.5 % efficiency; TCP payload 1460/1538 ≈ 949 Mb/s |
| Gigabit Ethernet, minimum frames | 64 + 8 + 12 = 84 bytes per frame | 1.488 million packets/s, so 672 ns per packet to process |
| PCIe Gen4 x16 | 16 GT/s × 16 × 128/130 ÷ 8 | 31.5 GB/s per direction (see *GPU Performance Analysis*) |

Rules that prevent mistakes:

- Write units on every number. **b** is bits and **B** is bytes. Line rates are usually decimal
  (10⁹), while memory sizes are often binary (GiB = 2³⁰).
- Account for **encoding** (8b/10b costs 20 %, 128b/130b about 1.5 %) and **protocol overhead**
  (headers, inter-frame gaps, CAN bit stuffing).
- **Peak is not sustained.** DRAM loses efficiency to refresh, bank conflicts and read/write
  turnarounds; budget for 60–80 % of peak unless measured.
- Sanity-check with a second method, such as bytes per frame × frames per second against the link rate.

## Little's law

For any stable system: **L = λ × W**. The average number of items inside equals the arrival rate times
the average time each spends inside. It holds for any arrival pattern or scheduling order, and it is the
most useful equation in systems work:

| Question | Calculation |
|---|---|
| NVMe queue depth to reach 500k IOPS at 100 µs latency | 500,000/s × 100 µs = **50** commands outstanding |
| Bytes in flight to saturate a GPU's memory | 1.5 TB/s × 500 ns ≈ **750 KB** (see [SIMT Execution, Warps and Occupancy](/lessons/gpu-simt-and-occupancy)) |
| UART receive buffer at 3 Mbaud if the ISR may be delayed 200 µs | 300,000 bytes/s × 200 µs = **60 bytes**: round up, with margin, to 128 |
| Requests in a service handling 2,000/s at 15 ms each | **30** concurrent, so 30 threads or async slots |

The inverse use is just as important. If a device allows only 8 outstanding reads and each takes 2 µs,
throughput can't exceed 8 ÷ 2 µs = 4 million reads/s, however fast the link is. **Concurrency limits
throughput when latency is fixed.**

## Queueing: why latency explodes

A single server with random arrivals at utilisation ρ (busy fraction) and service time *S*:

- **M/M/1** (random arrivals, random service times): mean response time **W = S ÷ (1 − ρ)**.
- **M/D/1** (random arrivals, fixed service time, like fixed-size DMA transfers): **W = S + ρS ÷ (2(1 − ρ))**.

A discrete-event simulation of 4 million jobs per row, against the formulas (times in units of *S*):

```c
double simulate_queue(double rho, double S, int deterministic, long n) {
    double t_arrive = 0, server_free = 0, total = 0;
    for (long i = 0; i < n; i++) {
        t_arrive += expo(S / rho);                   /* mean inter-arrival = S / rho */
        double start = t_arrive > server_free ? t_arrive : server_free;
        double service = deterministic ? S : expo(S);
        server_free = start + service;
        total += server_free - t_arrive;
    }
    return total / n;
}
```

| ρ | M/M/1 formula | simulated | M/D/1 formula | simulated |
|---|---|---|---|---|
| 0.50 | 2.00 | 2.00 | 1.50 | 1.50 |
| 0.80 | 5.00 | 4.98 | 3.00 | 3.00 |
| 0.90 | 10.00 | 10.00 | 5.50 | 5.46 |
| 0.95 | 20.00 | 20.10 | 10.50 | 10.65 |
| 0.99 | 100.00 | 96.66 | 50.50 | 47.66 |

What to take away:

- Going from 50 % to 90 % utilisation multiplies latency by **5**; from 90 % to 99 % by another 10. Systems
  that need low latency run at moderate utilisation on purpose.
- **Variability costs latency:** fixed service times halve the queueing delay compared with random
  ones. Batching, smoothing and admission control reduce variability.
- Near saturation, even 4 million jobs don't converge to the formula (96.66 against 100). Queues near
  ρ = 1 have enormous variance, which shows up in production as bursty tail latency.
- Real-time systems avoid this regime with worst-case analysis instead of averages (see *Schedulability
  Analysis*); queueing theory describes averages and distributions, not guarantees.

## Complexity and constant factors

Big-O says how cost grows. At the sizes firmware handles, constants and memory behaviour often decide.
Linear vs binary search over a sorted `int` array, measured on the build VM:

```c
static int linear_search(const int *a, int n, int key) {
    for (int i = 0; i < n; i++) if (a[i] >= key) return i;
    return n;
}
static int binary_search(const int *a, int n, int key) {
    int lo = 0, hi = n;
    while (lo < hi) { int mid = (lo + hi) / 2; if (a[mid] < key) lo = mid + 1; else hi = mid; }
    return lo;
}
```

| *n* | linear (ns) | binary (ns) |
|---|---|---|
| 8 | 4.3 | 5.3 |
| 16 | 6.5 | 7.8 |
| 32 | 11.1 | 7.6 |
| 64 | 24.6 | 11.4 |
| 256 | 60.8 | 13.3 |
| 4096 | 567.6 | 70.9 |

Linear search wins up to about 16 elements: it is branch-predictable and streams through memory, while
binary search's branches are unpredictable (see [Pipelines, Branch Prediction and Out-of-Order Execution](/lessons/cpu-microarchitecture)). By 4,096 elements, O(log *n*)
wins by 8×. The general lessons: measure at your actual sizes; prefer contiguous arrays to linked
structures (cache behaviour, see [Cache-Aware Programming and False Sharing](/lessons/cache-aware-programming)); and in real-time code, prefer **bounded
worst case** (a fixed-size table, O(1) bitmap allocators) over a better average with an unbounded tail,
such as hash tables with pathological collisions.

## Debug this

*Scenario: a telemetry gateway forwards sensor messages to a cloud link. In testing at 60 % of the
link's capacity, the 99th-percentile latency is 8 ms. A new customer doubles the traffic to about 95 %
of capacity, and the 99th percentile jumps to over 400 ms, with occasional buffer overflows.*

Diagnosis: queueing. At ρ = 0.6, the M/M/1 mean is 2.5 *S*; at 0.95 it is 20 *S*, eight times higher, and
the tail grows even faster, so a 50× jump in the 99th percentile is unsurprising. By Little's law, the
buffer occupancy rises with the delay: messages per second × latency exceeds the buffer, hence the
overflows. Fixes, in order: keep utilisation below about 70 % with headroom (a faster link, compression,
or aggregating small messages to reduce per-message overhead); reduce variability (pace bursty producers);
and set explicit priority and drop policies, so critical messages never queue behind bulk data. Then
re-measure the tail, not just the mean.

## Interview answer

> **"Your camera pipeline drops frames at peak load. How do you reason about it?"**
> "First the arithmetic. 1080p30 at two bytes per pixel is about 124 MB/s, and I check each link and
> memory budget against that with overhead and margin, using maybe 70 % of DRAM peak. Then Little's law
> for the buffers: frames in flight equals frame rate times pipeline latency, so if processing takes
> 100 ms at 30 fps I need at least three frame buffers plus one being filled and slack for jitter.
> Then utilisation: if any stage, like the encoder or a DMA engine, runs above about 80 %, its queueing
> delay climbs as one over one minus rho, and the bursts overflow buffers. So I look for the busiest
> stage, reduce its load or variability, size buffers from worst-case latency, and verify with
> per-stage timestamps at peak load."

## References

- J. D. C. Little, "A Proof for the Queuing Formula: L = λW", *Operations Research* 9(3), 1961.
- L. Kleinrock, *Queueing Systems, Volume 1: Theory*, Wiley, 1975.
- M. Harchol-Balter, *Performance Modeling and Design of Computer Systems: Queueing Theory in Action*,
  Cambridge University Press, 2013.
- IEEE Std 802.3 (Ethernet framing: preamble, inter-frame gap, minimum frame size).
- JEDEC, JESD79-4 (DDR4 SDRAM).
- J. Dean, "Latency numbers every programmer should know" (widely reproduced; measure your own, as in
  [Cache-Aware Programming and False Sharing](/lessons/cache-aware-programming)).
