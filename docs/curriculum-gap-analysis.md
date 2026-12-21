# Curriculum Gap Analysis

**Date:** 2026-12-20 · Baseline as audited in [curriculum-audit.md](curriculum-audit.md). The status
columns describe the **baseline**. The *Addressed by* column names the lesson, exercise or drill added in
this round. Where it says *planned*, the outline exists but the material does not yet. The current state
is in [curriculum-coverage-matrix.md](curriculum-coverage-matrix.md).

Legend: ✅ covered at senior depth · 🟡 partial (named or shallow) · ❌ missing.

## A. Advanced Embedded C and C++

| Topic | Baseline | Evidence | Addressed by |
|---|---|---|---|
| Pointer arithmetic, memory layout | 🟡 | `pointers-and-memory-layout` (layout, alignment); no pointer-provenance rules | `ub-aliasing-lifetime` |
| Stack, heap, static, thread-local storage | 🟡 | storage classes sketched; TLS absent | `ub-aliasing-lifetime` |
| Object lifetime and ownership | ❌ | — | `ub-aliasing-lifetime`, `cpp-object-model` |
| Undefined vs implementation-defined behaviour | 🟡 | integer UB covered; no taxonomy, no optimiser consequences | `ub-aliasing-lifetime` |
| Alignment, padding, packing | ✅ | `pointers-and-memory-layout` | — |
| Endianness | ✅ | lesson + exercise | — |
| volatile vs atomics | 🟡 | says what volatile is *not*; atomics never taught | `memory-model-and-atomics` |
| Strict aliasing | ❌ | — | `ub-aliasing-lifetime` |
| Linker scripts, sections | ✅ | `linker-scripts` | — |
| Startup code, boot | ✅ | `startup-code`, `soc-boot-flow` | — |
| Function pointers, callbacks | 🟡 | used in state machines, never examined (type safety, context pointers) | `cpp-object-model` (callbacks vs virtual dispatch) |
| RAII, move semantics, templates, smart pointers | 🟡 | RAII and templates yes; move semantics, `unique_ptr` absent | `cpp-object-model` |
| C++ object model, virtual dispatch | ❌ | vtables mentioned in one sentence | `cpp-object-model` |
| Exceptions and RTTI in embedded | ✅ | `cpp-without-heap-or-exceptions` | — |
| Concurrency and the C/C++ memory model | ❌ | — | `memory-model-and-atomics` |
| Lock-free programming | ❌ | "lock-free ring buffer" named only | `lock-free-programming`, exercise `spsc-ring-indices` |
| Cache-aware programming | ❌ | — | `cache-aware-programming` |
| Compiler optimisations, assembly inspection | 🟡 | `cpp-type-safe-registers` checks generated code once | `memory-model-and-atomics` (real AArch64 output), `cpu-microarchitecture` |
| MISRA, safety-oriented coding | 🟡 | DO-178C lesson mentions standards | `coding-standards-static-analysis` (lesson; no drill yet) |
| Performance and code-size optimisation | 🟡 | `-Os`, map files | `cache-aware-programming`, `performance-profiling` |

## B. ARM and Computer Architecture

| Topic | Baseline | Evidence | Addressed by |
|---|---|---|---|
| Cortex-M/R/A distinctions | ✅ | `arm-profiles-a-r-m` | — |
| Exceptions and privilege levels | ✅ | `cortex-m-overview`, `exception-levels-and-trustzone` | — |
| Interrupt controllers and priorities | 🟡 | NVIC yes; GIC (distributor, redistributor, affinity, LPIs) absent | `gic-interrupt-controller` *(planned)* |
| TrustZone, secure boot | 🟡 | 556-word lesson; signing lesson strong | — (signing lesson covers secure boot) |
| MMU and MPU | 🟡 | MMU good; MPU only in passing | `memory-corruption-debugging` (MPU stack guard) |
| Virtual memory, page tables, TLB | ✅/🟡 | walk and TLB yes; ASIDs, shootdowns and huge pages light | `linux-virtual-memory` |
| Cache architecture, write-through vs write-back | ✅ | `caches-and-coherency` | — |
| Cache coherence, MESI | ❌ | — | `coherence-and-barriers` |
| Memory barriers and ordering | ❌ | `__DSB()` mentioned for MMIO only | `coherence-and-barriers`, `memory-model-and-atomics` |
| Atomic operations (LL/SC, LSE) | ❌ | — | `memory-model-and-atomics` |
| Branch prediction, pipelines, out-of-order execution | ❌ | — | `cpu-microarchitecture` |
| Multicore architecture | 🟡 | big.LITTLE described | `coherence-and-barriers` |
| DMA and cache coherency | ✅ | three lessons (duplicated) | — |
| Memory bandwidth and latency | ❌ | — | `cache-aware-programming`, `performance-math` |
| Hardware performance counters | ❌ | — | `performance-profiling` |

## C. Embedded Linux and Kernel Development

The eight baseline modules are strong on the **driver API surface**. What is missing is the
kernel's own machinery, which interviewers probe to tell a driver integrator from a kernel engineer.

| Topic | Baseline | Evidence | Addressed by |
|---|---|---|---|
| Kernel architecture | 🟡 | implicit across lessons | `linux-processes-and-scheduler` |
| Process and thread model | ❌ | — | `linux-processes-and-scheduler` |
| System calls, context switching | ❌ | — | `linux-processes-and-scheduler` |
| Scheduler internals (EEVDF, RT classes) | ❌ | PREEMPT_RT covers policies only | `linux-processes-and-scheduler` |
| Virtual memory, page faults | ❌ | named in passing | `linux-virtual-memory` |
| Memory allocation and reclaim | 🟡 | allocator choice yes; buddy, slab internals and reclaim no | `linux-virtual-memory` |
| Modules, character and platform drivers, driver model | ✅ | 7 lessons | — |
| Device Tree | ✅ | — | — |
| ACPI | ❌ | named only | `acpi-for-driver-writers` *(planned)* |
| MMIO and register access | ✅ | — | — |
| IRQs, threaded IRQs, workqueues | ✅ | — | — |
| DMA mapping, scatter-gather | ✅ | `linux-dma-api` | — |
| IOMMU | ❌ | referenced only | `iommu-and-dma-remapping` |
| PCIe, MSI/MSI-X | 🟡 | driver side good; TLPs, ordering, AER absent | `iommu-and-dma-remapping` (ATS/PASID), `gpu-sync-and-recovery` (PCIe ordering) |
| Mutexes, spinlocks, atomics | 🟡 | locking chooser good; atomics and barriers absent | `memory-model-and-atomics` |
| RCU and memory barriers | 🟡 | ~20 lines on RCU | `coherence-and-barriers` (publication ordering); `rcu-in-depth` *(planned)* |
| Races and deadlocks | 🟡 | lockdep mentioned | `concurrency-bug-debugging` |
| Kernel power management, runtime PM, suspend/resume | ❌ | — | `linux-power-management` |
| Bootloaders and kernel boot | ✅ | — | — |
| Root filesystem and init | ✅ | — | — |
| Userspace interfaces | ✅ | `ioctl-mmap-poll`, sysfs | — |
| GDB, KGDB, ftrace, perf, crash dumps | 🟡 | ftrace, oops, KGDB yes; perf no | `performance-profiling` |
| Yocto and Buildroot | ✅ | — | — |
| Boot-time and performance optimisation | 🟡 | measuring boot time only | `performance-profiling` |
| Practical driver exercises | ❌ | 0 | exercise `ring-desc-reclaim` (descriptor-ring logic). Real kernel-module labs need a QEMU environment: see Remaining gaps. |

## D. GPU and Semiconductor Systems

The baseline taught **GPU firmware** well (command processors, microcontrollers, signing, power, bring-up)
but taught the **GPU itself** in one short overview. The four layers are now taught as distinct things:

| Layer | What it is | Baseline | Now |
|---|---|---|---|
| GPU architecture | SMs/CUs, SIMT, memory hierarchy, interconnect | 🟡 one overview | `gpu-simt-and-occupancy`, `gpu-memory-hierarchy` |
| GPU firmware | microcontrollers: scheduling, power, security, init | ✅ | (unchanged, strong) |
| GPU kernel driver | memory management, submission, fences, reset | ✅/🟡 | `gpu-sync-and-recovery` |
| GPU application programming | CUDA/HIP kernels, launch config, profiling | ❌ | `gpu-memory-hierarchy` (CUDA fundamentals), `gpu-performance-analysis` |

| Topic | Baseline | Addressed by |
|---|---|---|
| Execution model, SIMT vs SIMD | 🟡 | `gpu-simt-and-occupancy` |
| Warps and scheduling, SMs/CUs | 🟡 | `gpu-simt-and-occupancy` |
| Occupancy and resource limits | 🟡 (definition only) | `gpu-simt-and-occupancy`, exercise `gpu-occupancy` |
| Memory hierarchy: global, shared, local, constant | ❌ | `gpu-memory-hierarchy` |
| Coalescing, bank conflicts | ❌ | `gpu-memory-hierarchy` |
| Unified memory | 🟡 (migration in GPU MM lesson) | `gpu-memory-hierarchy` |
| Bandwidth and latency, roofline | ❌ | `gpu-performance-analysis` |
| PCIe and high-speed interconnects | 🟡 | `gpu-performance-analysis` (PCIe/NVLink arithmetic) |
| DMA and IOMMU | 🟡 | `iommu-and-dma-remapping` |
| Command submission and scheduling | ✅ | — |
| Firmware responsibilities | ✅ | — |
| Power and thermal | 🟡 | — (existing lesson; deepening *planned*) |
| Initialisation and bring-up | ✅ | — |
| Error handling and recovery | 🟡 | `gpu-sync-and-recovery` |
| CPU–GPU synchronisation | 🟡 | `gpu-sync-and-recovery` |
| Bottleneck analysis | ❌ | `gpu-performance-analysis` |
| CUDA fundamentals | ❌ | `gpu-memory-hierarchy` |
| Low-level GPU debugging | 🟡 | `gpu-sync-and-recovery` |

## E. Advanced Debugging and Performance Engineering

At baseline this was spread over four good tool lessons (`swd-and-gdb`, `hardfault-analysis`,
`kernel-debugging-tracing`, `oops-analysis`), with **no methodology, no failure-class lessons and no
performance engineering**. There is now a dedicated track.

| Topic | Baseline | Addressed by |
|---|---|---|
| JTAG/SWD, GDB, OpenOCD | ✅ | — |
| Hardware breakpoints and watchpoints | 🟡 | `memory-corruption-debugging` (watchpoint workflow) |
| Core dumps | 🟡 | `memory-corruption-debugging` |
| Stack and memory corruption | 🟡 | `memory-corruption-debugging` |
| Races, deadlocks | 🟡 | `concurrency-bug-debugging` |
| Intermittent and timing-sensitive bugs | ❌ | `debugging-methodology`, `concurrency-bug-debugging` |
| Watchdog and boot failures | 🟡 | `debugging-methodology` (scenarios); `boot-failure-debugging` *(planned)* |
| Logic analyser and oscilloscope workflows | ❌ | `debugging-methodology` (instrumentation section); `hw-sw-co-debugging` *(planned)* |
| Trace-based debugging (ETM/ITM, ftrace) | 🟡 | `trace-based-debugging` *(planned)* |
| Performance counters, CPU profiling, cache misses | ❌ | `performance-profiling` |
| False sharing | 🟡 | `cache-aware-programming` (measured) |
| Interrupt latency | ✅ | — |
| Throughput and latency analysis | ❌ | `performance-math`, `performance-profiling` |
| Root cause analysis | ❌ | `debugging-methodology` |

## F. Real-Time and Safety-Critical Systems

The learner's strongest background, and so the area where interviews will push hardest.

| Topic | Baseline | Addressed by |
|---|---|---|
| RTOS scheduling, fixed priority | ✅ | — |
| Rate-monotonic, EDF, response-time analysis | ❌ | `rt-schedulability-analysis`, exercise `response-time-analysis` |
| Priority inversion, inheritance | ✅ | — (blocking terms added in RTA lesson) |
| WCET analysis | ❌ | `deterministic-scheduling-wcet` |
| Deadline analysis, jitter, latency | 🟡 | `rt-schedulability-analysis` |
| Fault tolerance, redundancy | ❌ (planned outline) | `redundancy-and-voting` |
| Fault detection and recovery, watchdogs | ✅/🟡 | `safety-analysis` (diagnostics) |
| Safety mechanisms | ❌ (planned outline) | `safety-analysis` |
| FMEA, FTA, FMEDA, diagnostic coverage | ❌ | `safety-analysis` |
| Fault containment, independence, common cause | 🟡 | `safety-analysis`, `redundancy-and-voting` |
| DO-178C | 🟡 | — |
| DO-254 | ❌ (planned outline) | `do-254-hardware` (lesson; no drill yet) |
| ARP4754B / ARP4761A | ❌ (planned outline, wrong revisions) | `arp4754a-arp4761` re-titled for ARP4754B/ARP4761A and written |
| ISO 26262 | 🟡 | `safety-analysis` (FMEDA metrics SPFM/LFM/PMHF) |
| ISO 21448 SOTIF | ❌ (planned outline) | `sotif-iso-21448` (lesson; no drill yet) |
| Automotive SPICE | ❌ | `system-architecture-method` (process context) — *partial* |

## G. System Design and Architecture

At baseline: one interview-method lesson and 7 Studio scenarios. No lesson taught **architecture
method**.

| Topic | Baseline | Addressed by |
|---|---|---|
| Requirements decomposition, functional/logical architecture | ❌ | `system-architecture-method` |
| HW/SW partitioning, interface definition | ❌ | `system-architecture-method` |
| Real-time, memory, communication architecture | 🟡 | `system-architecture-method`, `autoland-architecture` |
| Fault management, redundancy, safety architecture | ❌ | `redundancy-and-voting`, `autoland-architecture` |
| Security architecture | 🟡 | signing lesson; Studio OTA scenario |
| Power management architecture | 🟡 | Studio GPU power scenario |
| Verification strategy, traceability | 🟡 | `system-architecture-method` |
| Trade-offs, scalability, maintainability | 🟡 | every new Studio scenario has a trade-off section |
| Scenarios: FMS, autoland, fly-by-wire, ADAS, BMS, gateway, autonomy, GPU, semiconductor | 3 of 9 (gateway, eVTOL FCC, GPU power) | Studio: `emergency-autoland`, `flight-management-system`, `ev-battery-management`, `adas-perception-ecu`, `gpu-firmware-scheduler`, `robot-autonomy-compute` |

## H. Engineering Mathematics and Fundamentals

| Topic | Baseline | Addressed by |
|---|---|---|
| Binary/hex arithmetic, bit manipulation, two's complement | ✅ | — |
| Number representation, fixed-point and floating-point | ❌ | `fixed-and-floating-point`, exercise `q15-math` |
| Boolean algebra | 🟡 (implicit) | — |
| Basic probability | ❌ | `safety-analysis` (failure rates, FTA arithmetic) |
| Time and frequency | ✅ | timer/UART/CAN lessons |
| Throughput, bandwidth, latency | ❌ | `performance-math` |
| Queueing fundamentals | ❌ | `performance-math` |
| Algorithmic complexity | ❌ | `performance-math` |
| Signal processing basics | 🟡 (ADC oversampling) | *planned* |
| Performance modelling | ❌ | `performance-math`, `gpu-performance-analysis` |

---

## The 20 most important gaps, prioritised

Scoring (1–5, higher = more urgent): **Freq** = how often interviews for the target roles probe it ·
**Imp** = technical importance in the job · **Sev** = how badly the baseline missed it · **Eff** = learning
effort, inverted (5 = quick win) · **Car** = career relevance across the target roles.
**Priority = 2×Freq + 2×Sev + Imp + Car + Eff** (frequency and severity are weighted double because the
goal is interview performance from a known starting point).

| # | Gap | Freq | Imp | Sev | Eff | Car | Priority | Addressed by |
|---|---|---|---|---|---|---|---|---|
| 1 | C/C++ memory model, atomics, volatile vs atomic | 5 | 5 | 5 | 3 | 5 | **33** | `memory-model-and-atomics` |
| 2 | Lock-free data structures (SPSC/MPMC, CAS, ABA) | 5 | 4 | 5 | 3 | 5 | **32** | `lock-free-programming` + exercise |
| 3 | Cache coherence (MESI), barriers, Arm ordering | 4 | 5 | 5 | 3 | 5 | **30** | `coherence-and-barriers` |
| 4 | Linux process model, syscalls, context switch, scheduler | 5 | 4 | 5 | 3 | 4 | **31** | `linux-processes-and-scheduler` |
| 5 | Linux virtual memory, page faults, allocators, reclaim | 4 | 5 | 5 | 2 | 5 | **29** | `linux-virtual-memory` |
| 6 | GPU SIMT execution and occupancy | 4 | 5 | 4 | 4 | 5 | **30** | `gpu-simt-and-occupancy` + exercise |
| 7 | GPU memory hierarchy, coalescing, CUDA fundamentals | 4 | 5 | 5 | 3 | 5 | **31** | `gpu-memory-hierarchy` |
| 8 | System design method + aerospace/automotive/GPU scenarios | 5 | 5 | 4 | 2 | 5 | **30** | `system-architecture-method`, `autoland-architecture`, 6 Studio scenarios |
| 9 | Debugging methodology, RCA, intermittent failures | 5 | 5 | 4 | 4 | 5 | **32** | `debugging-methodology` |
| 10 | Schedulability analysis (RMS, RTA, EDF) | 4 | 4 | 5 | 4 | 4 | **30** | `rt-schedulability-analysis` + exercise |
| 11 | Cache-aware programming, false sharing, locality | 4 | 4 | 5 | 4 | 4 | **30** | `cache-aware-programming` |
| 12 | Memory corruption debugging (stack, heap, UAF) | 4 | 5 | 4 | 4 | 5 | **30** | `memory-corruption-debugging` |
| 13 | Concurrency bug debugging (races, deadlock, TSan, lockdep) | 4 | 5 | 4 | 4 | 5 | **30** | `concurrency-bug-debugging` |
| 14 | CPU microarchitecture (pipelines, branch prediction, OoO, speculation) | 4 | 4 | 5 | 3 | 4 | **29** | `cpu-microarchitecture` |
| 15 | Performance profiling, PMU counters, perf | 4 | 4 | 5 | 3 | 4 | **29** | `performance-profiling` |
| 16 | UB, strict aliasing, object lifetime | 4 | 4 | 4 | 4 | 4 | **28** | `ub-aliasing-lifetime` |
| 17 | IOMMU/SMMU, DMA remapping, SVA | 3 | 5 | 5 | 3 | 5 | **29** | `iommu-and-dma-remapping` |
| 18 | Safety analysis: FMEA/FTA/FMEDA, DC, CCF | 3 | 5 | 5 | 3 | 4 | **28** | `safety-analysis` |
| 19 | Behavioural and staff-level leadership interviews | 5 | 3 | 5 | 4 | 5 | **32** | `senior-behavioural-interviews`, behavioural drills |
| 20 | Performance maths: bandwidth, Little's law, queueing, roofline | 4 | 4 | 5 | 4 | 4 | **30** | `performance-math`, `gpu-performance-analysis` |

Close runners-up, still open (see the coverage matrix): GIC interrupt controller, Linux power management
depth, ACPI and UEFI (decisive for Intel platform roles), RCU internals, trace-based
debugging, drills for DO-254 and SOTIF (their lessons now exist), and a QEMU-based kernel-module lab environment.

**The cross-cutting gap is not a topic: it is assessment.** Even with every topic written, MCQs alone
cannot show that a candidate can write a lock-free queue, defend an architecture or run a debugging
session. The answer is the readiness engine described in
[interview-readiness-framework.md](interview-readiness-framework.md).
