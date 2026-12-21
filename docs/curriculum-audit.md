# Firmware Academy — Independent Curriculum Audit

**Date:** 2026-12-20 · **Baseline:** `main` at `2d2dcaa` (before the changes made in this audit) ·
**Target learner:** an embedded engineer with about 9 years of aerospace and safety-critical experience,
preparing over 90 days for senior and staff interviews at NVIDIA, Qualcomm, AMD, Intel, Broadcom, TI, NXP, Arm,
and robotics and embedded Linux teams.

This document records what the curriculum **actually contained** at the baseline. Companion documents:
[gap analysis](curriculum-gap-analysis.md) · [role–skill matrix](role-skill-matrix.md) ·
[90-day roadmap](90-day-learning-roadmap.md) · [interview readiness framework](interview-readiness-framework.md) ·
[coverage matrix](curriculum-coverage-matrix.md). What changed as a result is in §8.

---

## 1. Method

Inspected directly. README text and module titles were not taken at face value:

| Artefact | Where | What was checked |
|---|---|---|
| 80 lesson bodies | `content/lessons/*.md` | Every lesson's section structure and word count, plus the number of code blocks. A full read of a sample across all seven tracks (shortest, longest, and the ones most relevant to the target roles). |
| 104 lesson outlines | `src/lib/db/seed/curriculum/*.ts` | Titles, summaries, objectives, and which outlines have no body |
| 406 check questions | `src/lib/db/seed/quizzes/*.ts` | Count per lesson, question style (definition or scenario), and explanation quality |
| 11 coding exercises | `src/lib/db/seed/exercises-content.ts` | Topic, difficulty, harness. The test suite already proves each solution passes and each starter fails. |
| 7 design scenarios | `src/lib/learning/design-scenarios.ts` | Domain, level, rubric depth |
| Assessment logic | `src/lib/learning/{quiz,recommend,srs,design}.ts`, quiz runner | Pass rule, retake behaviour, choice shuffling, revision triggers, what is recorded |
| Live application | `https://learning.srv922449.hstgr.cloud/api/health` → `{"status":"ok"}` | The production database is seeded from this repository (`npm run db:seed` inside `deploy.sh`), so the repository is the curriculum. The authenticated pages were not inspected (no credentials, by design). |

The word counts and question counts below come from a script run against the seed modules. The status and
level for each lesson are my judgement after reading.

**Status definitions used in this audit**, which are stricter than the app's own "Complete":

- **Complete**: substantial for its stated level, technically correct, and assessed by a lesson check.
- **Partial**: content exists and is assessed, but has gaps that matter at senior level: missing core
  concepts, terminology without reasoning, or under ~600 words on a deep topic.
- **Planned**: an outline only (title, summary, objectives). The app labels these honestly.
- **Placeholder**: appears implemented but holds little real material. **None found.** Every lesson file
  contains real, specific material, and the app never presents an outline as a lesson.

## 2. What genuinely exists and works

**Strengths. These are real, and better than most self-study material:**

1. **Accuracy discipline.** The progress log records that kernel examples were built as out-of-tree modules
   against 6.17 headers, Cortex-M code compiled against CMSIS and ST headers, and GPU examples run with
   assertion harnesses that inject faults. Spot checks agree: current kernel APIs are used
   (`timer_container_of`, single-argument I²C `probe`, `pcim_iomap_region`), and the I²C bus-recovery
   lesson was corrected after a simulation failed.
2. **Embedded Linux driver track** (22 lessons). It goes from the device model through devm, threaded IRQs,
   regmap, IIO, the DMA API and PCIe, then oops analysis and PREEMPT_RT with real captured output. It is the
   strongest part of the academy and directly relevant to NVIDIA, Qualcomm and Arm driver roles.
3. **Silicon lifecycle lessons** (pre-silicon, post-silicon bring-up, DFT and fuses, firmware signing, GPU
   microcontrollers). These topics are rare in public curricula and genuinely senior.
4. **Platform features that make a good engine.** SM-2 flashcards, missed questions turned into cards,
   timed System Design Studio sessions with rubrics, an isolated C runner, a source explorer with pinned
   commits, offline downloads, and an offline tutor.

**Weaknesses (detail in §4–§6):**

1. **Coverage stops at "how to use the hardware/OS" and rarely reaches "how it works underneath".** There is
   no memory model or atomics, no lock-free programming, no CPU microarchitecture, no coherence protocols,
   no Linux process, scheduler or virtual-memory internals, no IOMMU, no schedulability analysis, no
   safety-analysis methods (FMEA/FTA/FMEDA), and no performance engineering. These are exactly the areas
   where senior and staff interviews separate candidates.
2. **GPU coverage is firmware-centric and thin on the GPU itself.** There is one 572-word overview of SIMT,
   occupancy and memory. NVIDIA and AMD GPU systems interviews expect warp scheduling, the memory hierarchy,
   coalescing, occupancy arithmetic, roofline reasoning and CPU–GPU synchronisation.
3. **Assessment measures recognition, not capability.** It uses only 4-option multiple choice, the
   questions and choice positions are the same on every attempt, a retake is allowed immediately, and 80 %
   marks the lesson complete. A learner can pass by remembering positions.
4. **Practice is thin and clustered.** There are 11 exercises, all small single-function C tasks in the
   C-basics and protocol lessons. There are none for Linux drivers, ARM architecture, GPU, concurrency,
   performance or real-time analysis.
5. **There is no interview engine.** The interview track has 2 written lessons. There is no question
   bank, no levels, no timed mock interview, no behavioural preparation, and no readiness measure.
6. **There is no learning plan.** Nothing sequences the content into a schedule, and there is no diagnostic,
   no prerequisite graph and no confidence tracking.

## 3. Inventory — every track, module and lesson

**Totals at baseline:** 7 tracks · 37 modules · 104 lesson outlines · 80 written lessons (median 926 words)
· 406 multiple-choice questions · 11 coding exercises · 7 design scenarios · 0 interview drills.

**Audit classification of the 104 outlines:** 66 Complete · 14 Partial · 24 Planned · 0 Placeholder.
**Level mix of the 80 written lessons:** 16 Foundation · 50 Intermediate · 14 Advanced · 0 Senior/Staff.

Columns: Words · Code = fenced code blocks · Qs = check questions · Ex = coding exercises ·
Level F/I/A = Foundation/Intermediate/Advanced.

### Advanced Embedded C/C++

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| C for the Metal | volatile and Memory-Mapped I/O (`volatile-and-mmio`) | 411 | 3 | 6 | — | F | Partial | Correct on what volatile does not do, but never teaches the C11 alternative (atomics, memory_order). 407 words. |
| C for the Metal | Bit Manipulation for Registers (`bit-manipulation`) | 409 | 1 | 6 | 2 | F | Complete | Adequate for foundation; two exercises. |
| C for the Metal | Fixed-Width Integers and Integer Promotion (`integer-types-and-promotion`) | 612 | 4 | 6 | 1 | F | Complete | Good UB and wrap-around coverage. |
| C for the Metal | Pointers, Alignment and Memory Layout (`pointers-and-memory-layout`) | 630 | 3 | 6 | 1 | F | Partial | No storage durations beyond a sketch, no strict aliasing, no thread-local storage, no object lifetime. |
| Toolchain and Build | The Cross-Compilation Pipeline (`compilation-pipeline`) | 822 | 4 | 5 | — | I | Complete | Map files, ELF; no assembly-reading or optimisation-level analysis. |
| Toolchain and Build | Linker Scripts and the Memory Map (`linker-scripts`) | 872 | 5 | 5 | — | I | Complete | Solid. |
| Toolchain and Build | Startup Code and the Reset Handler (`startup-code`) | 831 | 2 | 5 | — | I | Complete | Solid. |
| C++ for Firmware | Zero-Cost Abstractions in Embedded C++ (`cpp-zero-cost-abstractions`) | 614 | 4 | 5 | — | I | Partial | RAII, constexpr, templates; no move semantics, value categories, object model or vtable layout. |
| C++ for Firmware | C++ Without the Heap or Exceptions (`cpp-without-heap-or-exceptions`) | 853 | 5 | 5 | — | I | Complete | Solid for firmware C++; mentions vtables only in passing. |
| C++ for Firmware | Type-Safe Register Access in C++ (`cpp-type-safe-registers`) | 770 | 5 | 5 | — | A | Complete | Strong, compiled examples. |
| RTOS Basics | Tasks and Preemptive Scheduling (`tasks-and-scheduling`) | 915 | 2 | 5 | — | I | Partial | Mechanics of an RTOS; no schedulability analysis (RMS/RTA/EDF). |
| RTOS Basics | Queues, Semaphores and Mutexes (`queues-and-semaphores`) | 830 | 4 | 5 | — | I | Complete | Solid. |
| RTOS Basics | Priority Inversion and Deadlock (`priority-inversion`) | 817 | 3 | 5 | — | I | Complete | Inheritance and ceiling explained; no blocking-time analysis. |
| Firmware Design | Finite State Machines (`state-machines`) | 870 | 3 | 5 | — | I | Complete | Solid. |
| Firmware Design | Event-Driven Architecture (`event-driven-architecture`) | 822 | 3 | 5 | — | I | Complete | Solid. |
| Debugging | SWD, JTAG and GDB (`swd-and-gdb`) | 908 | 6 | 5 | — | I | Complete | Good tooling intro; no scripted GDB, no trace (ETM/ITM) workflow depth. |
| Debugging | HardFault Analysis (`hardfault-analysis`) | 931 | 3 | 5 | — | A | Complete | Strong, practical. |
| Shipping Firmware | Bootloaders and OTA Updates (`bootloaders-and-ota`) | 913 | 2 | 5 | — | I | Complete | Solid. |
| Shipping Firmware | Low-Power Design (`low-power-design`) | 965 | 3 | 5 | — | I | Complete | Solid. |
| Shipping Firmware | Testing Firmware on the Host (`testing-firmware`) | 873 | 4 | 5 | — | I | Complete | Solid. |

### ARM and SoC Architecture

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| Architecture | ARM Cortex-M Overview (`cortex-m-overview`) | 919 | 1 | 5 | — | F | Complete | Solid. |
| Architecture | Memory Map and Bus Matrix (`memory-map-and-buses`) | 925 | 1 | 5 | — | F | Complete | Solid. |
| Architecture | Clocks, Oscillators and PLLs (`clocks-and-plls`) | 1139 | 3 | 5 | — | I | Complete | Solid. |
| Interrupts | The NVIC and Interrupt Service Routines (`nvic-and-isrs`) | 407 | 2 | 6 | 2 | F | Partial | 399 words; tail-chaining and BASEPRI named but not analysed; no exception-entry cycle accounting. |
| Interrupts | Interrupt Latency and Jitter (`interrupt-latency`) | 948 | 4 | 5 | — | I | Complete | Good, measured. |
| Digital I/O and Timers | GPIO: Modes, Pull-ups and Debouncing (`gpio`) | 1121 | 2 | 5 | — | F | Complete | Solid. |
| Digital I/O and Timers | Timers and PWM (`timers-and-pwm`) | 1349 | 6 | 5 | — | F | Complete | Solid. |
| Digital I/O and Timers | Watchdog Timers (`watchdogs`) | 1245 | 4 | 5 | — | I | Complete | Solid. |
| Serial Protocols | UART: Asynchronous Serial (`uart-basics`) | 450 | 1 | 6 | 2 | F | Partial | 428 words; foundation only. |
| Serial Protocols | SPI: Serial Peripheral Interface (`spi`) | 1278 | 1 | 5 | — | F | Complete | Solid. |
| Serial Protocols | I²C: Inter-Integrated Circuit (`i2c`) | 1262 | 4 | 5 | — | F | Complete | Solid, simulation-verified recovery. |
| Serial Protocols | CAN Bus Basics (`can-basics`) | 1507 | 3 | 5 | — | I | Complete | Solid. |
| Analog and DMA | Analog-to-Digital Converters (`adc`) | 1042 | 6 | 5 | — | F | Complete | Solid. |
| Analog and DMA | Direct Memory Access (`dma`) | 1250 | 3 | 5 | — | I | Complete | Solid. |
| Application Cores | Cortex-A, Cortex-R and Cortex-M Compared (`arm-profiles-a-r-m`) | 1033 | — | 5 | — | I | Complete | Good comparison; no code (appropriate). |
| Application Cores | Caches and Coherency (`caches-and-coherency`) | 682 | 1 | 5 | — | I | Partial | Maintenance operations are right; no MESI/MOESI, no snoop vs directory, no memory ordering, false sharing in one sentence. |
| Application Cores | The MMU and Virtual Memory (`mmu-and-virtual-memory`) | 1282 | 3 | 5 | — | I | Complete | Translation walk, TLB, stage 2; no ASID/TLB-shootdown cost or huge-page analysis. |
| Application Cores | Exception Levels and TrustZone (`exception-levels-and-trustzone`) | 559 | — | 5 | — | I | Partial | 556 words; secure boot chain and SMC calling convention only sketched. |
| SoC Integration | SoC Boot Flow: Boot ROM to Operating System (`soc-boot-flow`) | 1206 | 1 | 5 | — | I | Complete | Solid. |
| SoC Integration | AMBA Interconnect: AXI, AHB and APB (`amba-interconnect`) | 1240 | 1 | 5 | — | I | Complete | Solid. |
| SoC Integration | Power Domains, Clocks and Resets in SoCs (`soc-power-clocks-resets`) | 1238 | 4 | 5 | — | I | Complete | Solid. |

### Advanced Embedded Linux and Device Drivers

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| Boot, BSP and Build Systems | Embedded Linux Boot: U-Boot, Kernel, Init (`embedded-linux-boot-flow`) | 1255 | 3 | 5 | — | I | Complete | Solid. |
| Boot, BSP and Build Systems | Device Tree Fundamentals (`device-tree-fundamentals`) | 600 | 4 | 5 | — | I | Complete | Solid; ACPI only mentioned. |
| Boot, BSP and Build Systems | Building Images with Yocto and Buildroot (`yocto-and-buildroot`) | 1046 | 6 | 5 | — | I | Complete | Solid. |
| Kernel Modules | Kernel Modules and Kbuild (`kernel-modules-basics`) | 510 | 4 | 5 | — | F | Complete | Foundation. |
| Kernel Modules | Kernel Coding Rules: Memory, Errors and Logging (`kernel-coding-rules`) | 1085 | 4 | 5 | — | I | Complete | Strong. |
| Character Drivers | Character Device Drivers (`character-device-drivers`) | 545 | 4 | 5 | — | F | Complete | Foundation. |
| Character Drivers | ioctl, mmap and poll (`ioctl-mmap-poll`) | 1401 | 7 | 5 | — | I | Complete | Strong, compiled. |
| The Driver Model | The Linux Device Model: Bus, Device, Driver (`linux-device-model`) | 1186 | 3 | 5 | — | I | Complete | Strong. |
| The Driver Model | Platform Drivers and Device Tree Binding (`platform-drivers`) | 486 | 2 | 5 | — | F | Complete | Foundation; 485 words. |
| The Driver Model | Managed Resources with devm_ (`devm-managed-resources`) | 926 | 2 | 5 | — | I | Complete | Solid. |
| Interrupts and Concurrency in the Kernel | Interrupts, Threaded IRQs and Bottom Halves (`linux-interrupt-handling`) | 563 | 4 | 5 | — | I | Complete | Threaded IRQs and contexts; no IRQ domain/affinity depth. |
| Interrupts and Concurrency in the Kernel | Spinlocks, Mutexes and RCU (`kernel-locking`) | 544 | 4 | 5 | — | I | Partial | RCU in ~20 lines; no atomics/barriers, seqlocks, per-CPU data, lock-free lists or memory-model reasoning. |
| Interrupts and Concurrency in the Kernel | Timers, Workqueues and Kernel Threads (`kernel-timers-and-workqueues`) | 1215 | 6 | 5 | — | I | Complete | Strong, current APIs. |
| Bus and Device Subsystems | I²C and SPI Client Drivers (`i2c-spi-client-drivers`) | 1336 | 5 | 5 | — | I | Complete | Strong. |
| Bus and Device Subsystems | GPIO, Pinctrl and Regmap (`gpio-pinctrl-regmap`) | 1759 | 8 | 5 | — | I | Complete | Strong. |
| Bus and Device Subsystems | Industrial I/O and Input Subsystems (`iio-and-input`) | 1500 | 10 | 5 | — | I | Complete | Strong. |
| DMA, Memory and PCIe | The DMA API and Coherent Memory (`linux-dma-api`) | 1859 | 10 | 5 | — | A | Complete | Strong, current APIs; IOMMU only referenced. |
| DMA, Memory and PCIe | Memory Management for Driver Writers (`memory-for-drivers`) | 1753 | 8 | 5 | — | I | Complete | Allocators and CMA; no page allocator/reclaim/page fault internals. |
| DMA, Memory and PCIe | PCIe Driver Basics (`pcie-driver-basics`) | 1673 | 6 | 5 | — | I | Complete | Good; no TLP/ordering/link training/AER depth. |
| Debugging, Tracing and Real-Time | Kernel Debugging: printk, ftrace and Dynamic Debug (`kernel-debugging-tracing`) | 1546 | 10 | 5 | — | A | Complete | Strong, real output; no perf/PMU. |
| Debugging, Tracing and Real-Time | Oops and Panic Analysis (`oops-analysis`) | 1684 | 8 | 5 | — | A | Complete | Strong, real faddr2line. |
| Debugging, Tracing and Real-Time | Real-Time Linux: PREEMPT_RT and Latency (`preempt-rt-latency`) | 1879 | 6 | 5 | — | A | Complete | Strong, real cyclictest. |

### GPU and Semiconductor Firmware

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| GPU Architecture for Firmware Engineers | GPU Architecture for Firmware Engineers (`gpu-architecture-overview`) | 592 | — | 5 | — | I | Partial | 572 words of terminology; no occupancy arithmetic, memory hierarchy, coalescing or bandwidth reasoning. |
| GPU Architecture for Firmware Engineers | Command Submission and Scheduling (`gpu-command-submission`) | 1660 | 3 | 5 | — | A | Complete | Strong, tested ring/fence code. |
| GPU Architecture for Firmware Engineers | GPU Memory: VRAM, GPU MMU and Page Tables (`gpu-memory-management`) | 1760 | 1 | 5 | — | A | Complete | Strong; page walk tested. |
| GPU and SoC Firmware Roles | Embedded Microcontrollers in GPUs and SoCs (`gpu-microcontrollers`) | 1710 | 3 | 5 | — | A | Complete | Strong. |
| GPU and SoC Firmware Roles | Power, Clock and Thermal Management (`power-thermal-management`) | 649 | 1 | 5 | — | I | Partial | 637 words; DVFS and control loop sketched, no power-capping or telemetry depth. |
| GPU and SoC Firmware Roles | Firmware Loading, Signing and Security (`firmware-signing-and-security`) | 1647 | 5 | 5 | — | A | Complete | Strong. |
| Silicon Validation and Bring-Up | Pre-Silicon Validation: Simulation, Emulation and FPGA (`pre-silicon-validation`) | 1483 | 2 | 5 | — | A | Complete | Strong. |
| Silicon Validation and Bring-Up | Post-Silicon Bring-Up (`post-silicon-bringup`) | 1726 | 2 | 5 | — | A | Complete | Strong. |
| Silicon Validation and Bring-Up | DFT, Fuses and Production Test (`dft-fuses-production`) | 1875 | 3 | 5 | — | A | Complete | Strong. |

### Automotive System Design

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| Vehicle E/E Architecture | Vehicle E/E Architecture: From ECUs to Zonal (`vehicle-ee-architecture`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Vehicle E/E Architecture | AUTOSAR Classic (`autosar-classic`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Vehicle E/E Architecture | AUTOSAR Adaptive and Service-Oriented Architecture (`autosar-adaptive`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| In-Vehicle Networks | CAN FD and CAN XL (`can-fd-and-xl`) | 763 | — | 5 | 1 | I | Complete | Solid; exercise. |
| In-Vehicle Networks | Automotive Ethernet, SOME/IP and TSN (`automotive-ethernet`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| In-Vehicle Networks | LIN and FlexRay (`lin-and-flexray`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Functional Safety | ISO 26262 Fundamentals (`iso-26262-fundamentals`) | 701 | — | 5 | — | I | Partial | 685 words; HARA and decomposition outlined; no FMEDA metrics (SPFM/LFM/PMHF), no worked analysis. |
| Functional Safety | Safety Mechanisms in Firmware (`firmware-safety-mechanisms`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Functional Safety | SOTIF (ISO 21448) (`sotif-iso-21448`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Cybersecurity and Updates | ISO/SAE 21434 Cybersecurity Engineering (`iso-21434-cybersecurity`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Cybersecurity and Updates | Secure Boot and HSMs in ECUs (`ecu-secure-boot-hsm`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Cybersecurity and Updates | Over-the-Air Updates in Vehicles (`vehicle-ota-updates`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Diagnostics and Flashing | UDS Diagnostics (ISO 14229) (`uds-diagnostics`) | 735 | — | 5 | 1 | I | Complete | Solid; exercise. |
| Diagnostics and Flashing | Bootloaders and Flashing over CAN (`can-bootloader-flashing`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |

### Avionics System Design

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| Avionics Architectures | Federated Avionics vs Integrated Modular Avionics (`federated-vs-ima`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Avionics Architectures | ARINC 653 Partitioning (`arinc-653-partitioning`) | 573 | 1 | 5 | — | I | Partial | 572 words; no schedule construction or WCET budgeting. |
| Avionics Architectures | Redundancy and Voting Architectures (`redundancy-and-voting`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Certification Standards | DO-178C Software Assurance (`do-178c`) | 701 | — | 5 | — | I | Partial | 686 words; objectives overview, no worked traceability or MC/DC example. |
| Certification Standards | DO-254 and Complex Electronic Hardware (`do-254-hardware`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Certification Standards | ARP4754A and ARP4761: System Safety Process (`arp4754a-arp4761`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Avionics Data Buses | ARINC 429 (`arinc-429`) | 681 | 2 | 5 | 1 | I | Complete | Solid; exercise. |
| Avionics Data Buses | MIL-STD-1553 (`mil-std-1553`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Avionics Data Buses | AFDX / ARINC 664 Part 7 (`afdx-arinc-664`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Engineering for Certification | Deterministic Scheduling and WCET (`deterministic-scheduling-wcet`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Engineering for Certification | Coding Standards and Static Analysis (`coding-standards-static-analysis`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |

### Senior Engineering Interview Preparation

| Module | Lesson | Words | Code | Qs | Ex | Level | Audit status | Evidence |
|---|---|---|---|---|---|---|---|---|
| Technical Fundamentals | Embedded C Interview Questions That Matter (`interview-c-questions`) | 844 | 5 | 5 | — | I | Complete | Good answer-framing; C only. |
| Technical Fundamentals | Concurrency, Interrupts and RTOS Questions (`interview-concurrency-questions`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Technical Fundamentals | Debugging Scenario Questions (`interview-debugging-scenarios`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| System Design Interviews | Approaching Embedded System Design Interviews (`embedded-system-design-interviews`) | 722 | — | 5 | — | A | Complete | Good structure; one worked example would make it much stronger. |
| System Design Interviews | Worked Example: A Battery-Powered Data Logger (`design-practice-data-logger`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Senior and Staff Behaviours | Senior Behavioural Interviews (`senior-behavioural-interviews`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |
| Senior and Staff Behaviours | Technical Leadership and Design Reviews (`technical-leadership-design-reviews`) | — | — | — | — | — | Planned | Outline only (title, summary, objectives). |

## 4. Assessment mechanisms

| Mechanism | What the code does | Problem at senior level |
|---|---|---|
| Lesson check (`quiz.ts`, quiz runner) | 5–6 MCQs; pass ≥ 80 % marks the lesson complete; immediate unlimited retakes | Same questions, same order on every attempt. Choices are shuffled **deterministically** (`shuffleChoices` seeds by question text), so the correct letter never moves. A retake measures memory of the previous attempt. |
| Question style | Sampled ~60 of the 406: roughly half are scenario-framed ("hangs at -O2 but works at -O0"), half definitional | Better than typical, but recognition only. Nothing asks the learner to *produce* an explanation, a design or a fix. |
| Answer exposure | Answers are sent to the client for instant feedback | Acceptable for a single-user study app, but it means the check cannot be a trustworthy capability gate on its own. |
| Revision queue (`recommend.ts`) | Due when *time since last opened* passes 3/10/30/90-day steps, or the last score was below 80 % | Opening a lesson resets the clock. Nothing re-tests retention. |
| Weak topics | Quiz misses + flashcard lapses + failed exercises | A sound signal, but it covers only lessons that have exercises (8 of 80). |
| Flashcards (SM-2) | Learner-graded recall; missed questions become cards | Good, standard. |
| Coding exercises | 11 C functions, hidden harness, isolated runner | Good mechanism, small and shallow bank. There is no timing, and showing the solution has no effect on credit. |
| Design Studio | 7 scenarios, 5/15/45/60-minute timers, key-point rubric, self-score 0–2, optional AI review | The best assessment in the academy. Limited by self-scoring and by having only 7 scenarios, none of them aircraft FMS, autoland, BMS, ADAS or a semiconductor platform. |
| Confidence tracking | None | Overconfident wrong answers (the most dangerous kind in an interview) are invisible. |
| Readiness score | None | XP and streaks reward activity, not capability. |

## 5. Structural problems

**Duplicated content** (reinforcement is fine, but these repeat the same explanation instead of building on
it):

- The chain of trust is explained four times: `bootloaders-and-ota`, `soc-boot-flow`,
  `firmware-signing-and-security`, `exception-levels-and-trustzone`.
- Cache maintenance for DMA (clean/invalidate rules) appears three times: `caches-and-coherency`, `dma`,
  `linux-dma-api`.
- Page-table basics appear three times: `mmu-and-virtual-memory`, `gpu-memory-management`,
  `memory-for-drivers`.
- Priority inversion appears in both `priority-inversion` and `queues-and-semaphores`.

**Shallow explanations** (Partial above): `volatile-and-mmio`, `nvic-and-isrs`, `caches-and-coherency`,
`kernel-locking`, `gpu-architecture-overview`, `power-thermal-management`, `exception-levels-and-trustzone`,
`iso-26262-fundamentals`, `do-178c`, `arinc-653-partitioning`, `tasks-and-scheduling`,
`cpp-zero-cost-abstractions`, `pointers-and-memory-layout`, `uart-basics`.

**Missing prerequisites:**

- The Linux driver track assumes **operating-system internals** (processes, system calls, context
  switches, virtual memory and page faults) that no lesson teaches.
- `kernel-locking`, `gpu-command-submission` (which uses `memory_order`) and `preempt-rt-latency` assume a
  **memory-ordering** model that is never taught.
- `tasks-and-scheduling` and `preempt-rt-latency` teach mechanisms without the **scheduling theory** needed
  to argue a deadline is met.
- The GPU lessons assume **PCIe transaction ordering and bandwidth arithmetic** that the PCIe lesson does
  not cover.
- No lesson teaches **number representation** (fixed-point, IEEE 754), although ADC, control-loop and
  ARINC 429 BNR lessons rely on it.

**Disconnected learning objectives:**

- 72 of 80 lessons have no exercise, so objectives that say "implement", "design" or "debug" are assessed
  only by multiple choice.
- Design scenarios are not linked from the lessons whose material they need.
- The interview track does not link back to the technical tracks and has no question bank.
- There is no prerequisite graph, so the app cannot say "do X before Y".

## 6. Initial scores (baseline)

Scored against the stated goal: senior and staff interviews at the companies listed, not "a good embedded
course". A 10 would mean a strong candidate needs nothing else.

| # | Dimension | Score | Evidence |
|---|---|---|---|
| 1 | Technical depth | **5** | Accurate, verified, current. However, 66 of 80 lessons are Foundation or Intermediate and none reach senior depth: RCU gets about 20 lines, the GPU execution model 572 words, and there are no internals of the scheduler, memory management or coherence. |
| 2 | Topic coverage | **4** | Of the eight areas in the brief: A (C/C++) about 50 % covered, B (architecture) about 45 %, C (Linux) about 55 %, D (GPU) about 30 %, E (debug/perf) about 25 %, F (RT/safety) about 25 %, G (system design) about 15 %, H (maths) about 10 %. See the gap analysis. |
| 3 | Relevance to target jobs | **5** | Driver, ARM and silicon-lifecycle content maps well to NVIDIA, Qualcomm and Arm postings. Weak on what GPU systems roles test (GPU memory and performance), what Intel platform roles test (UEFI, ACPI, x86) and what every role tests (concurrency and the memory model). |
| 4 | Practical engineering experience | **3** | 11 single-function C exercises. No driver labs, debugging labs, concurrency labs or performance measurements. The learner never builds, breaks or measures anything substantial. |
| 5 | Interview preparation | **3** | 2 written lessons. No question bank, levels, timed simulation, behavioural preparation, follow-up questions or model answers. |
| 6 | System design capability | **4** | The Studio mechanism is good. Only 7 scenarios, no lesson on architecture method (requirements decomposition, partitioning, ICDs, traceability), and no aerospace or ADAS scenario despite the learner's background. |
| 7 | Debugging capability | **4** | HardFault, oops, ftrace and SWD lessons are good. No methodology, no memory-corruption or race lessons, no perf or PMU, no scenario practice. |
| 8 | Assessment quality | **3** | Recognition-only MCQs that can be passed by memorising positions, plus a self-scored Studio. Nothing produces evidence of capability. |
| 9 | Learning progression | **4** | Tracks are ordered sensibly. No diagnostic, no plan, no prerequisites, and revision is triggered by the calendar, not by retention. |
| 10 | Overall senior-level readiness | **3** | A learner who completed everything would interview well on Linux drivers and embedded basics at mid-senior level. They would be exposed on the memory model, lock-free code, microarchitecture, GPU performance, scheduling analysis, safety analysis, staff-level design and behavioural rounds. |

**Baseline mean: 3.8 / 10.**

## 7. Verdict

The academy at baseline was a **well-built, accurate, mid-level embedded course with a strong Linux driver
track**, wrapped in a good learning platform. It was not a senior or staff interview preparation programme.
Its "Complete" labels were truthful by its own definition (lesson + check). By the bar of this audit, 14
of those lessons are partial, and whole areas the target roles test were absent. The most damaging gaps
are not exotic topics. They are the fundamentals underneath everything else: the memory model,
concurrency, microarchitecture, OS internals, scheduling analysis, and an assessment system that measures
recall instead of capability.

## 8. What changed after this audit

Re-scored on 2026-12-20 against the same bar, after the implementation round. The same rule applies:
a 10 means a strong candidate needs nothing else.

**What was built.**

- **Lessons and tracks.** 29 new hand-written lessons with checks (80 → 109). Three new tracks:
  Debugging and Performance; Real-Time, Safety and Architecture; Engineering Maths (ADR-022).
- **Exercises.** 5 new coding exercises (11 → 16).
- **Interview readiness engine.** 37 timed interview drills in 12 categories with rubrics, critical
  items, randomised follow-ups and model answers. Mock interview loops. Readiness scoring per role
  that is designed to resist memorisation (ADR-023).
- **Quiz checks.** Per-attempt shuffling and confidence ratings in the lesson checks (ADR-024).
- **Design Studio.** 6 new scenarios (7 → 13), including autoland, FMS, BMS, ADAS, GPU scheduler and
  robot compute.
- **Planning and tracking.** A 90-day plan with a diagnostic. A generated concept coverage matrix:
  83 concepts. After merging `main` (below): 60 covered, 18 partial, 5 gaps (ADR-027).

| # | Dimension | Baseline | Now | Why not higher |
|---|---|---|---|---|
| 1 | Technical depth | 5 | **7** | The new lessons reach senior depth on the memory model, lock-free code, microarchitecture, coherence, kernel processes and VM, GPU SIMT/memory/performance, schedulability and safety analysis. **None of the 14 shallow lessons listed in §5 were revised.** RCU, the GIC and x86 platform firmware are still missing. |
| 2 | Topic coverage | 4 | **7** | 60 / 83 concepts covered by a strict bar. The 5 gaps are the GIC, ACPI/UEFI, kernel module labs, running GPU code and trace. MISRA, DO-254 and SOTIF now have lessons (from `main`) but no practice. |
| 3 | Relevance to target jobs | 5 | **7** | Strong for NVIDIA systems, Qualcomm, AMD, Arm and embedded Linux roles. Intel platform roles remain poorly served (no x86, UEFI or ACPI). |
| 4 | Practical engineering experience | 3 | **4** | 16 exercises, still mostly single functions. No driver labs on QEMU, no GPU execution, no measured performance labs. Drills train explanation and design, not building. This is now the weakest dimension. |
| 5 | Interview preparation | 3 | **7** | 37 drills, timed mode, follow-ups and mock loops exist. Staff-level material is thin (3 staff drills). Scores are self-assessed. |
| 6 | System design capability | 4 | **6** | Architecture method lesson, a worked autoland architecture, 13 scenarios and the FBW drill. Every design answer is still self-scored, and there is no feedback from a second human. |
| 7 | Debugging capability | 4 | **6** | Method, memory-corruption, concurrency and profiling lessons plus scenario drills. No broken system to actually debug, and no trace. |
| 8 | Assessment quality | 3 | **6** | Shuffling, confidence calibration, follow-ups, critical caps and down-weighted repeats close the memorisation loopholes. Self-scoring is the remaining validity limit. A learner who scores generously will see an inflated readiness score. |
| 9 | Learning progression | 4 | **6** | Diagnostic, a role-weighted 90-day plan and the concept map exist. There is still no enforced prerequisite graph, and the lesson revision queue is still calendar-based. |
| 10 | Overall senior-level readiness | 3 | **6** | Someone who completes the plan with honest scores should hold their own in senior loops for the roles in row 3. The likely remaining failures are live coding speed, hands-on kernel or GPU questions, and staff-level design depth. |

**Merged with `main`.** While this round was in progress, a parallel session completed the Automotive,
Avionics and Interview Preparation tracks on `main` (PRs #10–#12, 20 lessons). After the merge, 129 of
136 lessons are complete. Four lessons were written on both sides (WCET, redundancy and voting,
ARP4754B/ARP4761A, senior behavioural interviews). This branch's versions were kept (ADR-029). The
scores above were **not** raised for the merged lessons, because this audit has not reviewed them
in depth.

**Mean: 3.8 → 6.2 / 10.** This is a material improvement, not a finished programme. In priority
order, these would move the score next:

1. A QEMU-based kernel-module lab in the runner (practical experience).
2. Revising the 14 shallow lessons.
3. The GIC, RCU and ACPI/UEFI lessons.
4. More staff-level drills.
5. A way to check self-scores, such as AI review as a second opinion when AI is on, or recorded mock
   interviews with a peer.

