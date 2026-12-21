# Curriculum Status Report

Audit date 2026-12-21, commit `ff5bda8`. Counts were produced by scripts run against
`src/lib/db/seed/**`, `src/lib/learning/drill-bank*.ts` and `content/lessons/*.md` in this session, and the
seed was applied to a fresh database ("seeded 10 tracks, 51 modules, 136 lessons, 129 lesson-check quizzes,
16 exercises").

**What counts as a lesson.** Only a hand-written `content/lessons/<slug>.md` file. Outlines (title,
summary and objectives with no file) are reported separately and never counted as content. AI-generated
lessons are not stored in the repository and are not counted.

**Note on the track list.** You asked about seven tracks. The product now has **ten**: the original seven
plus three added by the December curriculum audit (Debugging and Performance; Real-Time, Safety and
System Architecture; Engineering Mathematics). All ten are reported; the original seven are marked ★.

## 1. Summary

| | Count |
|---|---|
| Tracks / modules | 10 / 51 |
| Lessons in the outline | 136 |
| Hand-written lessons | **129** (95 %) |
| Outlines only (no content) | **7** |
| Lesson checks (hand-written MCQ quizzes) | 129 (one per hand-written lesson), 680 questions, all with explanations |
| Coding labs (C exercises, real gcc) | 16 |
| Interview drills | 37 (111 follow-up questions), 12 categories, at audit; 43 after PW-11 |
| Design Studio scenarios | 13 |
| Lessons with a `## References` section | **29 / 129** (22 %) at audit; **136 / 136** after PW-10 |
| Lessons with linked practice (exercise or drill) | 71 / 129 (55 %) at audit; 77 / 136 after PW-11 |
| Lessons flagged "shallow" by the previous audit and still not expanded | 14 |
| Placeholder text (TODO/TBD/lorem) in lesson files | **None found** (the only `TODO`s are in exercise starter code, by design) |

## 2. Per-track table

Column definitions: **Practical** = Studio scenarios whose `track` is this track (plus the coding labs, which
are also practical). **Interview Qs** = drills that link to at least one lesson in this track (a drill can
link to several tracks, so this column does not sum to 37). **Refs** = lessons with a References section.

| Track | Modules | Lessons (written / outline) | Quizzes (Qs) | Coding labs | Practical (scenarios) | Interview Qs | Refs | Avg words |
|---|---|---|---|---|---|---|---|---|
| ★ 1 Advanced Embedded C/C++ | 9 | 24 / 24 | 24 (128) | 5 | 1 | 17 | 4 | 898 |
| ★ 2 ARM and SoC Architecture | 8 | 24 / 25 | 24 (125) | 5 | 1 | 7 | 3 | 1 100 |
| ★ 3 Embedded Linux and Device Drivers | 9 | 26 / 28 | 26 (134) | **0** | 1 | 7 | 4 | 1 213 |
| ★ 4 GPU and Semiconductor Firmware | 4 | 13 / 13 | 13 (69) | 1 | 2 | 7 | 4 | 1 569 |
| 5 Debugging and Performance | 3 | 4 / 6 | 4 (24) | 0 | 0 | 7 | 4 | 1 747 |
| 6 Real-Time, Safety and Architecture | 3 | 5 / 6 | 5 (30) | 1 | 1 | 9 | 5 | 1 917 |
| 7 Engineering Mathematics | 3 | 2 / 3 | 2 (12) | 1 | 0 | 2 | 2 | 1 552 |
| ★ 8 Automotive System Design | 5 | 14 / 14 | 14 (70) | 2 | 3 | **2** | **0** | 1 331 |
| ★ 9 Avionics System Design | 4 | 10 / 10 | 10 (52) | 1 | 3 | 4 | 2 | 1 173 |
| ★ 10 Senior Engineering Interview Prep | 3 | 7 / 7 | 7 (36) | 0 | 1 | 6 | 1 | 1 282 |
| **Total** | **51** | **129 / 136** | **129 (680)** | **16** | **13** | 37 unique | **29** | |

## 3. Embedded Linux and Device Drivers — module-by-module verification

You asked to verify eight modules. The track actually has **nine** (the ninth, *Kernel Core Internals*,
was added by the audit). Every module contains hand-written material; two modules each have one outline.

| # | Module | Lessons (words) | Status |
|---|---|---|---|
| 1 | Boot, BSP and Build Systems | embedded-linux-boot-flow (1 255), device-tree-fundamentals (600), yocto-and-buildroot (1 046), **uefi-acpi-platform-firmware (OUTLINE)** | 3 / 4 |
| 2 | Kernel Modules | kernel-modules-basics (510), kernel-coding-rules (1 085) | 2 / 2 |
| 3 | Character Drivers | character-device-drivers (545), ioctl-mmap-poll (1 401) | 2 / 2 |
| 4 | The Driver Model | linux-device-model (1 186), platform-drivers (486), devm-managed-resources (926) | 3 / 3 |
| 5 | Interrupts and Concurrency in the Kernel | linux-interrupt-handling (563), kernel-locking (544, *shallow*), **rcu-in-depth (OUTLINE)**, kernel-timers-and-workqueues (1 215) | 3 / 4 |
| 6 | Bus and Device Subsystems | i2c-spi-client-drivers (1 336), gpio-pinctrl-regmap (1 759), iio-and-input (1 500) | 3 / 3 |
| 7 | DMA, Memory and PCIe | linux-dma-api (1 885), memory-for-drivers (1 779), pcie-driver-basics (1 673) | 3 / 3 |
| 8 | Debugging, Tracing and Real-Time | kernel-debugging-tracing (1 546), oops-analysis (1 684), preempt-rt-latency (1 879) | 3 / 3 |
| 9 | Kernel Core Internals | linux-processes-and-scheduler (1 399), linux-virtual-memory (1 210), iommu-and-dma-remapping (1 291), linux-power-management (1 242) | 4 / 4 |

**Verdict:** all eight original modules exist with real learning material; 26 / 28 lessons written. Weak
points: no hands-on driver lab (the runner compiles user-space C only; a kernel lab needs QEMU), the
early lessons (kernel-modules-basics, character-device-drivers, platform-drivers, linux-interrupt-handling,
kernel-locking, device-tree-fundamentals) are short (486–600 words) compared with the later ones, and RCU
— a staple of driver interviews — is still an outline.

## 4. The seven outlines (not counted as content)

| Track | Slug | Why it matters |
|---|---|---|
| ARM | `gic-interrupt-controller` | Every Cortex-A/Arm server interview; concept matrix gap |
| Embedded Linux | `uefi-acpi-platform-firmware` | Decisive for Intel/AMD platform roles; gap |
| Embedded Linux | `rcu-in-depth` | Common driver/kernel interview topic |
| Debug/Perf | `hw-sw-co-debugging` | ETM/ITM trace, logic analyser; gap |
| Debug/Perf | `boot-failure-debugging` | Bring-up interviews |
| RT/Safety/Arch | `gpu-subsystem-architecture` | GPU systems design roles |
| Eng. Maths | `systems-data-structures` | Systems coding rounds |

## 5. Content quality

**Sampled reading.** Long-form lessons (e.g. `linux-dma-api`, `gpu-sync-and-recovery`,
`memory-model-and-atomics`) are accurate, structured (concept → steps → debugging → interview answer) and
at senior depth. The shortest lessons (e.g. `nvic-and-isrs`, 399 words) are correct but read as a
summary: they state facts without worked examples, failure analysis or the "why" a senior interviewer
probes.

**Still shallow** (flagged in `docs/curriculum-audit.md` §5; current word count):
`nvic-and-isrs` 399, `volatile-and-mmio` 427, `uart-basics` 428, `kernel-locking` 543,
`exception-levels-and-trustzone` 556, `arinc-653-partitioning` 572, `gpu-architecture-overview` 597,
`pointers-and-memory-layout` 629, `cpp-zero-cost-abstractions` 634, `power-thermal-management` 637,
`do-178c` 686, `iso-26262-fundamentals` 712, `caches-and-coherency` 723, `tasks-and-scheduling` 900.
Several were touched by PR #14 only to *remove* duplicated text, not to deepen them.

**Source reference coverage is the biggest quality gap.** 100 of 129 lessons cite no sources. The
Automotive track has none, even though it summarises ISO 26262, ISO 21434, ISO 21448 and AUTOSAR. No
lesson links to a primary source by URL (standards and Arm/kernel documentation are named in the 29 that
have references). For a standards-heavy curriculum this is a correctness and trust issue, not cosmetic.

**Assessment depth.** Each lesson's check is 5–6 recognition MCQs. Applied practice exists for 55 % of
lessons. Tracks 8 (Automotive) and 10 (Interview) are the least practised: 3 of 14 and 3 of 7 lessons
have any linked exercise or drill.

## 6. Missing topics (from the concept matrix, `docs/curriculum-coverage-matrix.md`)

83 concepts: **60 covered, 18 partial, 5 gaps.**

- **Gaps (no lesson):** GIC; ACPI/UEFI; hands-on kernel module labs; running GPU code; ETM/ITM/CoreSight
  trace.
- **Partial (lesson but no applied practice, or shallow):** C++ object model (no C++ exercise), MISRA,
  AMBA interconnects, Linux processes/scheduler, Linux VM, RCU, boot flow/Yocto, GPU microcontrollers,
  power/thermal, co-debugging, PREEMPT_RT, DO-254, SOTIF, Automotive SPICE, event-driven/state-machine
  architecture, Studio self-scoring, CRC theory, signal processing.

## 7. Curriculum completion score — 94 % (77 % at audit)

Weighted so that volume alone cannot dominate:

| Component | Weight | Measure | Value | Points |
|---|---|---|---|---|
| Lessons written | 50 % | 136 / 136 | 100 % | 50.0 |
| Depth (not flagged shallow) | 20 % | 136 / 136 | 100 % | 20.0 |
| Source references | 15 % | 136 / 136 | 100 % | 15.0 |
| Applied practice linked | 15 % | 77 / 136 | 56.6 % | 8.5 |
| **Total** | | | | **93.5 %** |

Updated 2026-12-21 after PW-08: the seven outlines are now hand-written lessons with checks (722
questions in total) and references. None of the seven has linked practice yet, so the practice ratio fell.
Updated again after PW-10: every lesson has a References section (enforced by
`tests/unit/lesson-references.test.ts`). The 100 new sections name primary sources (standards, Arm and
vendor manuals, kernel documentation, books); every kernel documentation path was checked to exist
upstream, but each citation was not re-read against every claim in its lesson.
Updated again after PW-09: the 14 lessons flagged as shallow in `curriculum-audit.md` §5 were
expanded (now 1 300–1 700 words each) with measured or compiled worked examples, a "Debug this" failure
analysis and an interview answer, guarded by `tests/unit/lesson-depth.test.ts`.
Updated again after PW-11: six applied drills for MISRA C, CAN, UDS, AUTOSAR Classic, DO-254 and SOTIF
(43 drills and 132 follow-ups in all), linked from their lessons, so 77 / 136 lessons now have linked practice; the concept
matrix moved from 60 to 65 covered concepts. The remaining gap is applied practice for 59 lessons.

**Readiness verdict:** usable now for serious study of embedded C, ARM, Linux drivers, GPU firmware,
automotive and avionics. Not yet senior-complete: the seven outlines are written (PW-08), every lesson cites sources (PW-10) and the shallow lessons are expanded
(PW-09); practice for the lessons without exercises or drills must be closed before calling the curriculum finished.
