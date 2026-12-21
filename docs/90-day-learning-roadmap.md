# 90-Day Learning Roadmap

**Audience:** an embedded firmware engineer with about nine years in aerospace and safety-critical work,
preparing for senior and staff interviews in GPU, SoC, embedded Linux, safety-critical and robotics teams.

The roadmap is implemented in the app at **/plan** (data in `src/lib/learning/plan.ts`, progress from
real activity). This document explains the reasoning. The plan is 13 weeks (91 days) in three phases.

## Why this shape

- **Fundamentals first, because every loop probes them.** The audit found that the most damaging gaps
  were not exotic: the memory model, concurrency, microarchitecture and debugging method. Every target
  company asks about them, and weakness there shows in system design and debugging rounds too. Weeks
  1–4 are the same for every role.
- **Depth where you are weakest, for the role you want.** Weeks 5–10 are six depth blocks. Their
  order comes from your **role-weighted gaps** (role weight × (100 − category score)), measured from the
  diagnostic and the first four weeks of drills. The order is provisional until week 5 starts. It is then
  frozen, so the plan does not reshuffle under you.
- **Simulation last, so it measures something.** Weeks 11–13 are behavioural preparation, staff-level
  design and full mock loops, followed by retakes of your weakest drills after restudying them.
- **Your background is an asset, but it is not a pass.** Real-time and safety blocks will feel familiar.
  The drills there are set at senior and staff level (multicore interference, ASIL decomposition review,
  fly-by-wire architecture), because interviewers push hardest on the area a candidate claims.

## Phase 1: Foundations (weeks 1–4, fixed)

| Week | Focus | Lessons | Applied practice |
|---|---|---|---|
| 1 | **Diagnostic**, then C under scrutiny | integer promotion, UB/aliasing/lifetime, volatile and MMIO, memory layout | exercises `field-insert-extract`, `endian-serialization`; drills `register-field-macros`, `integer-promotion-review` |
| 2 | Memory model and concurrency | memory model and atomics, lock-free programming, coherence and barriers, priority inversion, concurrency bug debugging | exercises `spsc-ring-indices`, `nested-critical-sections`; drills `flag-handoff-ordering`, `priority-inversion-explain`, `spsc-ring-buffer` |
| 3 | Microarchitecture, caches and interrupts | CPU microarchitecture, caches, cache-aware programming, interrupt latency, NVIC, exception levels | exercise `priority-grouping`; drills `dma-cache-maintenance`, `interrupt-latency-budget` |
| 4 | Debugging method | debugging methodology, memory corruption, HardFault analysis, profiling | drills `corrupted-global`, `rtos-stack-overflow`, `intermittent-boot`; **first mock loop** |

**The diagnostic** (week 1, days 1–2) is one timed drill in each of the six categories most weighted for
your target role, at intermediate level where one exists. Answer without references and score honestly.
A low diagnostic score is useful, not a failure: it decides what weeks 5–10 cover first.

## Phase 2: Depth (weeks 5–10, ordered by your gaps)

| Block | Categories | Lessons | Applied practice |
|---|---|---|---|
| Linux drivers and DMA | Linux drivers, memory debugging | platform drivers, devm, interrupts, DMA API, IOMMU, kernel locking, oops analysis | exercise `ring-desc-reclaim`; drills `platform-probe`, `threaded-irq-i2c`, `rx-ring-driver`, `dma-use-after-free`, `kernel-oops-null` |
| GPU architecture and performance | GPU | GPU overview, SIMT and occupancy, memory hierarchy, performance analysis, command submission, sync and recovery | exercise `gpu-occupancy`; drills `gpu-coalescing`, `gpu-occupancy-calc`, `gpu-hang-recovery`; Studio `gpu-firmware-scheduler` |
| Real-time scheduling and WCET | RT scheduling | tasks and scheduling, schedulability analysis, WCET and cyclic scheduling, ARINC 653, PREEMPT_RT | exercises `response-time-analysis`, `tick-timeouts`; drills `rm-response-time`, `blocking-ceiling`, `multicore-interference` |
| Safety engineering | Safety reviews | safety analysis, ISO 26262, DO-178C, ARP4754B/ARP4761A, redundancy and voting | drills `fmea-review`, `dal-assignment`, `asil-decomposition` |
| System architecture and design | System design | architecture method, design interviews, autoland architecture, OTA, low power | drills `battery-logger`, `ota-update-design`, `fbw-computer-architecture`; Studio `emergency-autoland`, `adas-perception-ecu`, `ev-battery-management` |
| Data structures, maths and fixed point | DSA, coding | performance maths, fixed/floating point, bit manipulation, kernel timers | exercises `q15-math`, `power-of-two-and-popcount`, `crc8-frame-check`; drills `fixed-block-pool`, `timer-management`, `bitmap-allocator`, `fixed-point-pi` |

Orders the algorithm produces with no evidence at all (every category at 0; ties keep the table order):

| Target role | Weeks 5 → 10 |
|---|---|
| GPU firmware / kernel driver | GPU → Linux drivers → DSA and maths → system design → real-time → safety |
| Embedded Linux / BSP | Linux drivers → DSA and maths → system design → GPU → real-time → safety |
| SoC / platform firmware | DSA and maths → Linux drivers → system design → GPU → real-time → safety |
| Safety-critical / real-time | real-time → safety → system design → DSA and maths → Linux drivers → GPU |
| Robotics / autonomy | system design → real-time → DSA and maths → GPU → safety → Linux drivers |

With real evidence, a category you already score well in moves later. For this learner, a strong
real-time result in the diagnostic would push safety ahead of real-time even for a safety-critical target.

## Phase 3: Simulation (weeks 11–13, fixed)

| Week | Focus | Work |
|---|---|---|
| 11 | Staff-level design and behavioural | behavioural lesson; drills `hardest-bug-story`, `safety-disagreement`, `influence-without-authority`; Studio `flight-management-system`, `robot-autonomy-compute` |
| 12 | Mock loops and weakest areas | two mock loops; restudy and retake your three weakest drills; drills `perf-regression`, `lock-free-queue-review` |
| 13 | Final loops and maintenance | two more loops; retakes; drill `exception-levels-boot`; set the maintenance routine for the interview period |

## Daily and weekly routine

The routine assumes a full-time job. Sessions marked **phone** are designed for 2–10 minutes on a phone.
Sessions marked **desk** need a keyboard.

| When | Minutes | Device | What |
|---|---|---|---|
| Every day | 5 | phone | Review due flashcards. Spaced repetition (SM-2) decides what returns, so forgetting drives revision rather than the calendar. |
| Every day | 5–10 | phone | One lesson check from this week. Rate confidence (Guess/Unsure/Sure) on every answer. Question and choice order is shuffled each attempt. |
| Every day | 2–5 | phone | Re-read one drill's follow-ups and pitfalls, or a 5-minute Studio lightning sketch. |
| Mon–Thu | 60–90 | desk | One lesson in depth, its exercise against the real C runner, then one **timed** drill from this week. |
| Saturday | 90–120 | desk | A mock loop (from week 4) or a 45-minute Studio session, scored the same day. |
| Sunday | 30 | desk | Read the readiness page. Retake any drill under 70 % whose lesson you have restudied. Otherwise rest. |

That is about 6–8 hours a week. Fewer hours stretch the plan; they do not make it skippable. If a week
slips, finish its drills before moving on. The plan's week counter keeps moving, and the readiness score
shows the truth either way.

## Adaptive revision

Revision is driven by evidence rather than a fixed calendar:

- **Flashcards** (SM-2) bring back what you are forgetting. Missed quiz questions can be added as cards
  with one tap.
- **Confidence ratings** separate knowledge from guessing. A correct guess earns little in the
  knowledge score, and confidently wrong answers trigger a calibration penalty on readiness.
- **Readiness decay** (45-day half-life) means a category you have not practised recently loses score.
  It shows up again in "Work on next" and in the weakest-drill retakes.
- **Weak topics and the revision queue** on the Practice page flag lessons whose checks you failed or
  that you have not reviewed for a long time.

## What the plan cannot do

- It cannot verify your self-scores. Score as a demanding interviewer would, or the readiness number
  is meaningless. The optional AI review in the Design Studio is a second opinion, not a grader.
- It does not run GPU code or load kernel modules: there is no GPU or QEMU lab in the runner.
  Exercises cover the logic, and the lessons show compiled output and real tool traces.
- It covers the eight areas of the brief, with gaps listed in the
  [coverage matrix](curriculum-coverage-matrix.md): GIC, ACPI/UEFI, RCU internals,
  trace-based debugging and hardware co-debugging are not yet taught. DO-254, SOTIF and MISRA have
  lessons but no drills yet.
- For Intel or AMD platform-firmware roles specifically, the missing x86/UEFI/ACPI material is a real
  gap that this plan does not close.
