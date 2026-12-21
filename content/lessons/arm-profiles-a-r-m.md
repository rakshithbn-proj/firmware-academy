## Three profiles for three jobs

Arm designs its CPU cores in three **profiles**, each tuned for a different kind of product. They
share an instruction-set heritage, but they make opposite trade-offs between throughput,
predictability, cost and power.

| | Cortex-A (Application) | Cortex-R (Real-time) | Cortex-M (Microcontroller) |
|---|---|---|---|
| Built for | Running rich operating systems fast | Hard real-time work at high clock rates | Low cost, low power, simple control |
| Memory management | MMU with virtual memory | MPU (protection without translation) | Optional MPU |
| Interrupt controller | GIC (Generic Interrupt Controller) | GIC or vendor controller | NVIC, built into the core |
| Typical software | Linux, Android, hypervisors | RTOS, bare metal, safety OS | Bare metal, RTOS |
| Timing | High average speed, variable latency (caches, TLBs, speculation) | Bounded latency; TCM for code that must run predictably | Short, predictable latency |
| Safety options | "AE" variants with split/lock cores for automotive | Dual-core lockstep, ECC on memories and buses | ECC, MPU, TrustZone on Armv8-M |
| Examples | Cortex-A53, A55, A72, A78 | Cortex-R5, R52, R82 | Cortex-M0+, M4, M7, M33 |

## Why the A profile has an MMU

An application processor runs many programs that do not trust each other. The **MMU** gives each
process its own virtual address space and lets the kernel move, share and protect memory at page
granularity. That is what makes Linux, demand paging and memory-mapped files possible.

The price is unpredictability. A memory access can miss in the cache and in the TLB and trigger a
table walk; an interrupt can arrive while the core is deep in speculative execution; the OS can
schedule something else. Average performance is excellent, and the worst case is hard to bound. A-class
cores are not "bad at real time", but proving a deadline on them is difficult.

## Why the R profile exists

Some systems need both high performance and guaranteed timing: hard-disk and SSD controllers,
cellular modems, automotive engine and brake controllers, flight-control computers. Cortex-R cores
answer that with:

- **Tightly coupled memory (TCM)**: fast on-core RAM with fixed access time, for code and data that
  must not suffer cache misses.
- **An MPU instead of an MMU**: memory protection with no translation tables to walk. The Cortex-R52
  adds a second MPU stage under a hypervisor, so several RTOS partitions can be isolated from each
  other.
- **Fast, bounded interrupt handling**, including low-latency interrupt modes.
- **Lockstep**: two identical cores run the same instructions on the same inputs, and hardware
  compares their outputs every cycle. A mismatch, caused for example by a radiation-induced bit flip,
  raises a fault immediately. This is a standard way to reach the highest automotive safety level
  (ASIL D).

The Cortex-R82 brings 64-bit execution and an optional MMU to the R profile, so a single core can
run real-time software and, if needed, Linux.

## Why the M profile exists

Most embedded products need a small, cheap, frugal processor that reacts quickly to the outside
world. Cortex-M strips away what such systems do not need: no MMU, no complex OS support, often no
cache. In exchange it offers an interrupt controller integrated into the core, C-friendly exception
entry, deep sleep modes and silicon small enough to sell for well under a dollar. Earlier lessons in
this track cover it in detail.

## big.LITTLE: two A-class sizes on one chip

Phones and tablets alternate between bursts of heavy work and long stretches of almost nothing.
**big.LITTLE** (and its successor, DynamIQ) puts high-performance cores (such as Cortex-A78) and
efficient cores (such as Cortex-A55) in one SoC. Both implement the same architecture, so the OS
can move a thread between them at any time. Linux's Energy Aware Scheduler places light work on the
efficient cores and moves demanding threads to the big ones.

## Heterogeneous SoCs: an A-core with M-class companions

Many application processors also include one or more Cortex-M or Cortex-R cores running their own
firmware:

| SoC | Application cores | Companion cores |
|---|---|---|
| ST STM32MP157 | 2 × Cortex-A7 | 1 × Cortex-M4 |
| NXP i.MX 8M Mini | Up to 4 × Cortex-A53 | 1 × Cortex-M4 |
| TI AM64x | Up to 2 × Cortex-A53 | Up to 4 × Cortex-R5F and 1 × Cortex-M4F |

The companions take the jobs Linux is bad at:

- **Hard real-time control**: motor loops, fieldbus timing, sensor sampling with microsecond jitter.
- **Always-on, low-power work**: watching sensors or a wake word while the big cores sleep.
- **Safety and supervision**: an independent core that keeps the system safe if Linux crashes, often
  in its own power and clock domain.
- **Fast boot**: the M-core can be running a CAN stack or showing a rear-view camera image long
  before Linux is up.

The cores communicate through shared memory and a hardware **mailbox** that raises interrupts on the
other side. On Linux the standard stack is `remoteproc` (load, start and stop the companion's
firmware) and `RPMsg` (message channels over shared memory), with OpenAMP providing the matching
code on the RTOS side.

Partitioning is an architecture decision: which peripherals, clocks and memory regions belong to which
core, and who resets whom. A peripheral driven by both Linux and the M-core at once is a bug waiting
to happen.

## Choosing a profile

Start from the requirements, not from the processor:

| Requirement | Points to |
|---|---|
| Linux, a GUI, complex networking, gigabytes of RAM | Cortex-A |
| Microsecond deadlines at hundreds of MHz, lockstep safety | Cortex-R |
| Simple control, battery life, lowest cost | Cortex-M |
| Rich OS **and** hard real time | A heterogeneous SoC (A plus M or R), or two chips |
| Highest safety level with significant compute | Cortex-R lockstep, or automotive A-class with split/lock, plus a safety MCU |

A common mistake is choosing an application processor and then trying to make Linux meet deadlines it
was never designed for. When the real-time part is small and well defined, giving it its own core is
usually simpler, cheaper to verify and more robust.

## References

- Arm, *Arm Architecture Reference Manual for A-profile architecture* (DDI 0487), *Arm Architecture Reference Manual for R-profile AArch32 architecture* and the *Armv8-M Architecture Reference Manual* (DDI 0553).
- Arm, *big.LITTLE Technology: The Future of Mobile* (white paper, 2013).
- Linux kernel `Documentation/staging/remoteproc.rst` and `Documentation/staging/rpmsg.rst` (Linux talking to companion M-class cores).
