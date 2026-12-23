# Role-to-Skill Coverage Matrix

**Date:** 2026-12-20.

**What this is based on.** Public job postings found on 2026-12-20, mostly through job aggregators.
Aggregator copies can be stale, and an official careers page is authoritative for any specific opening.
The postings show a consistent picture:

- **NVIDIA** system software roles: GPU and display kernel-mode drivers and embedded firmware; strong C/C++
  and low-level systems programming; multi-threaded kernel drivers; full boot sequence on embedded/edge
  platforms; often 8+ years. Preferred extras include upstream kernel contributions, KVM/QEMU/VFIO, IOMMU,
  PCIe SR-IOV, Arm and RISC-V, and functional-safety certification of drivers.
  [example](https://jobs.anitab.org/companies/nvidia/jobs/53352484-senior-systems-software-engineer-linux-kernel-drivers) ·
  [example](https://jobs.anitab.org/companies/nvidia/jobs/97861159-senior-software-engineer-virtualization-and-linux-kernel)
- **Qualcomm** embedded roles: low-level C and assembly, ARMv8, driver development in RTOS or kernel
  environments, multi-processor concepts, hands-on JTAG debugging.
  [example](https://www.dice.com/job-detail/04284e66-9ddb-4e95-bf4e-9a3359008748)
- **AMD** GPU firmware roles: embedded firmware, GPU driver/runtime, OS kernel internals, microcontroller
  fundamentals, hardware power and frequency control, system-level debug, hardware bring-up, performance
  optimisation. [example](https://www.dice.com/job-detail/78b06208-c1f6-464d-8f0a-0fc6124f8791)
- **Intel** platform firmware roles: UEFI/EDK II, coreboot, Slim Bootloader, early boot code, Boot Guard,
  TPM, ACPI, PCIe, USB, SMBIOS, x86 architecture, JTAG and GDB.
  [example](https://jobs.intel.com/en/job/-/uefi-development-engineer/41147/76130863152)
- **Arm** systems software roles: the whole stack from bare-metal firmware through bootloaders to the
  kernel; TF-A, EDK II, Linux, TF-M, U-Boot; ACPI and UEFI; pre-silicon bring-up at staff level.
  [example](https://careers.arm.com/job/bristol/staff-firmware-engineer/33099/66574169968)

Interview *formats* are not documented in postings. What follows about interview emphasis is my
assessment of common practice for these role families. It is not a claim about any company's current
loop.

**No curriculum guarantees an offer.** Interviews also test speed under pressure, communication and
team fit, and they are noisy. The goal is to remove knowledge gaps as a cause of failure.

## 1. Skill groups

| ID | Skill group | Mandatory for |
|---|---|---|
| S1 | Embedded C fluency: pointers, bit manipulation, UB, memory layout | all roles |
| S2 | Concurrency: memory model, atomics, locks, lock-free code | all roles |
| S3 | Modern C++ (object model, RAII, move semantics, templates) | NVIDIA, Arm, robotics (advantage elsewhere) |
| S4 | Systems data structures and algorithms (ring buffers, pools, bitmaps, lists, hashing, complexity) | all roles (coding rounds) |
| S5 | CPU architecture: caches, coherence, barriers, pipelines, MMU | all roles |
| S6 | ARM specifics: exception levels, GIC/NVIC, TrustZone, AArch64 | Qualcomm, Arm, NXP, TI (advantage for NVIDIA Tegra) |
| S7 | x86 platform: UEFI, ACPI, SMM, Boot Guard | Intel (advantage for AMD) |
| S8 | Linux kernel internals: processes, scheduler, MM, syscalls | NVIDIA, Qualcomm, Arm, Linux/kernel roles |
| S9 | Linux driver development: device model, IRQs, DMA, PCIe | NVIDIA, Qualcomm, AMD, Arm, Linux/kernel roles |
| S10 | IOMMU, virtualisation, PCIe depth (SR-IOV, ATS, AER) | NVIDIA virtualisation/data-centre (advantage elsewhere) |
| S11 | GPU architecture and performance (SIMT, memory hierarchy, roofline) | NVIDIA and AMD GPU roles |
| S12 | GPU and SoC firmware (microcontrollers, power, security, bring-up) | AMD firmware, NVIDIA firmware, Qualcomm SoC |
| S13 | Debugging methodology and tools (JTAG, GDB, trace, crash analysis) | all roles |
| S14 | Performance engineering (profiling, PMU, latency and throughput) | NVIDIA, AMD, Arm, robotics |
| S15 | Real-time analysis (scheduling theory, WCET, latency) | robotics, automotive, aerospace, principal architect |
| S16 | Safety and certification (DO-178C, ISO 26262, FMEA/FTA) | aerospace, automotive, NVIDIA DRIVE/robotics (advantage) |
| S17 | System architecture and design interviews | senior (expected), staff/principal (decisive) |
| S18 | Behavioural and leadership (influence, conflict, ambiguity, mentoring) | all roles; decisive at staff |
| S19 | Bring-up and silicon lifecycle (pre/post-silicon, DFT) | AMD, Intel, NVIDIA, Qualcomm firmware |
| S20 | Engineering maths: number representation, bandwidth, queueing | all roles (implicit in design rounds) |

## 2. Role matrix

**M** = mandatory (a weakness here usually ends the loop) · **A** = advantage (differentiates) ·
· = rarely tested.

| Skill | NV Sr Systems SW | NV GPU Systems SW | QC Sr Embedded | AMD Sr Firmware | Intel Sr Platform FW | Arm Systems SW | Sr Embedded Linux/Kernel | Principal Embedded Architect |
|---|---|---|---|---|---|---|---|---|
| S1 C fluency | M | M | M | M | M | M | M | M |
| S2 Concurrency | M | M | M | M | M | M | M | M |
| S3 Modern C++ | A | M | A | A | · | A | · | A |
| S4 Systems DSA | M | M | M | M | M | M | M | A |
| S5 CPU architecture | M | M | M | M | M | M | M | M |
| S6 ARM specifics | A | A | M | A | · | M | A | A |
| S7 x86 platform | · | · | · | A | M | · | · | · |
| S8 Kernel internals | M | M | M | A | A | M | M | A |
| S9 Linux drivers | M | M | M | A | A | M | M | A |
| S10 IOMMU / virtualisation / PCIe depth | A | M | A | A | M | A | A | A |
| S11 GPU architecture and performance | A | M | · | M | · | A | · | A |
| S12 GPU/SoC firmware | A | A | A | M | A | A | · | A |
| S13 Debugging | M | M | M | M | M | M | M | M |
| S14 Performance engineering | M | M | A | M | A | M | A | A |
| S15 Real-time analysis | A | · | A | · | · | · | A | M |
| S16 Safety and certification | A | · | A | · | · | · | · | M |
| S17 System design | M | M | M | M | M | M | M | M |
| S18 Behavioural/leadership | M | M | M | M | M | M | M | M |
| S19 Bring-up / silicon lifecycle | A | A | A | M | M | A | · | A |
| S20 Engineering maths | M | M | M | M | M | M | M | M |

## 3. Curriculum coverage per skill group

Coverage: **●** strong (lessons + practice + drills) · **◐** partial · **○** absent. *Baseline* is
`main` before this audit; *Now* is after this round of changes. The coverage matrix has the detail.

| Skill | Baseline | Now | What closed the gap / what is still missing |
|---|---|---|---|
| S1 C fluency | ◐ | ● | `ub-aliasing-lifetime`; C coding drills; existing exercises |
| S2 Concurrency | ○ | ● | `memory-model-and-atomics`, `lock-free-programming`, `concurrency-bug-debugging`, SPSC exercise, concurrency drills |
| S3 Modern C++ | ◐ | ◐ | `cpp-object-model` added; still no templates/metaprogramming lesson beyond registers |
| S4 Systems DSA | ○ | ◐ | `performance-math` (complexity), DSA coding drills, ring/pool exercises. Still no dedicated DSA lesson series. |
| S5 CPU architecture | ◐ | ● | `cpu-microarchitecture`, `coherence-and-barriers`, `cache-aware-programming` |
| S6 ARM specifics | ● | ● | existing ARM track, `gic-interrupt-controller`; exception-level, interrupt-latency, GIC wiring and posted-write drills |
| S7 x86 platform | ○ | ◐ | `uefi-acpi-platform-firmware` and the ACPI drill. Other x86 platform topics, such as SMM, are only mentioned |
| S8 Kernel internals | ○ | ● | `linux-processes-and-scheduler`, `linux-virtual-memory` |
| S9 Linux drivers | ● | ● | existing track + `linux-power-management`; hands-on module labs still need QEMU |
| S10 IOMMU / virtualisation | ○ | ◐ | `iommu-and-dma-remapping`; KVM/VFIO/SR-IOV only introduced |
| S11 GPU architecture/perf | ◐ | ● | `gpu-simt-and-occupancy`, `gpu-memory-hierarchy`, `gpu-performance-analysis`, occupancy exercise |
| S12 GPU/SoC firmware | ● | ● | existing + `gpu-sync-and-recovery` |
| S13 Debugging | ◐ | ● | new Debugging and Performance track; debugging scenario drills |
| S14 Performance engineering | ○ | ● | `performance-profiling`, `cache-aware-programming`, `performance-math` |
| S15 Real-time analysis | ○ | ● | `rt-schedulability-analysis`, `deterministic-scheduling-wcet`, RTA exercise |
| S16 Safety/certification | ◐ | ◐ | `safety-analysis`, `redundancy-and-voting`, ARP4754B/4761A, FMEA, DAL, ASIL, DO-254 and SOTIF drills. ASPICE has only process context, and certification practice on a real project can't be replaced by lessons |
| S17 System design | ◐ | ● | `system-architecture-method`, `autoland-architecture`, 16 Studio scenarios |
| S18 Behavioural/leadership | ○ | ◐ | `senior-behavioural-interviews`, behavioural drills. Only live practice closes this fully. |
| S19 Bring-up | ● | ● | existing GPU/semiconductor track |
| S20 Engineering maths | ○ | ● | `fixed-and-floating-point`, `performance-math`, Q15 exercise |

## 4. Role-specific readiness

Estimates of how well the **curriculum** (not the learner) prepares someone with the target profile for
each role, if the 90-day plan is completed with honest drill scores. The ratings are judgements, stated to
make trade-offs explicit.

| Role | Baseline | Now | Biggest remaining risk |
|---|---|---|---|
| NVIDIA Senior Systems Software Engineer | Low | **Good** | Live coding speed in C/C++. Virtualisation (KVM/VFIO) depth for some teams. |
| NVIDIA GPU Systems Software Engineer | Low | **Moderate–Good** | No hands-on CUDA (no GPU in the environment); GPU driver internals beyond submission and memory management. |
| Qualcomm Senior Embedded Software Engineer | Moderate | **Good** | Hexagon DSP and modem specifics are not covered, and are role-specific. |
| AMD Senior Firmware Engineer | Moderate | **Good** | x86 server boot and BIOS settings for data-centre roles. |
| Intel Senior Platform Firmware Engineer | Low | **Low–Moderate** | One lesson and one drill on UEFI and ACPI. **SMM, Boot Guard and hands-on EDK II work are not covered.** Do not target these roles without them. |
| Arm Systems Software Engineer | Moderate | **Good** | TF-A and EDK II hands-on work. The SMMU and the GIC are covered (`iommu-and-dma-remapping`, `gic-interrupt-controller`). |
| Senior Embedded Linux/Kernel Engineer | Moderate | **Good** | Upstream workflow (patches, review), and real module labs on QEMU. |
| Principal Embedded Systems Architect | Moderate | **Good** | Leadership evidence comes from the learner's career, not the curriculum. Strongest fit for the aerospace background. |

**Recommendation from this matrix:** for a 90-day programme, the strongest return is on NVIDIA systems
software, Qualcomm, AMD firmware, Arm and embedded Linux roles, which share S1, S2, S5, S8, S9, S13, S14
and S17. Intel platform firmware needs an extra 2–3 week x86/UEFI module that is not yet in the academy.
