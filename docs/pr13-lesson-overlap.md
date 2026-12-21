# PR #13 lesson overlap review

Date: 2026-12-21. This review covers PR #13, "Curriculum audit, interview readiness engine and 90-day plan", from branch
`claude/keen-goodall-ln3tin` at `53413fb`. PR #13 was still open when this was written.

**Scope.** This document only records the overlap. No lesson content was changed.

## Summary

- PR #13 adds **25 new lesson files**. It also rewrites **4 lessons that `main` had already written**
  (see §4); the PR body counts those as part of its "29 new lessons".
- **No new lesson duplicates an existing one.** The highest whole-document similarity is 0.45, and no
  pair has the same scope.
- **4 pairs overlap strongly.** In each pair, the same code, the same explanation or the same check
  question appears in both lessons (§1). These are worth fixing before or soon after the merge.
- **11 pairs overlap partially.** The new lesson goes deeper into a topic that an older lesson
  introduces, so one section is taught twice (§2). These need cross-links, not rewrites.
- **No lesson links to another lesson.** Neither the new lessons nor the older ones contain a slug
  link. Where a new lesson points somewhere, it names the other lesson's title in prose. Of the
  fifteen pairs in §1–§2, thirteen have no pointer in either direction.
- **4 check questions are near-duplicates** across overlapping lessons (§1, §2).

## How this was checked

1. Listed every lesson on the PR branch from `src/lib/db/seed/curriculum/*.ts`: 136 lessons in total,
   129 with content.
2. Compared every new lesson with every other lesson using TF‑IDF cosine similarity on the markdown,
   with code blocks removed.
3. For each candidate pair, compared section headings, read the matching sections side by side, and
   counted shared key terms.
4. Compared all 679 check questions (`src/lib/db/seed/quizzes/*.ts`) with the same method, and kept
   pairs above 0.35 where at least one side is a new lesson.
5. Searched both directions for slug links and for references to other lessons by title in prose.

The similarity numbers below show how much vocabulary two lessons share. They do not measure duplication
directly. Every verdict below comes from reading the sections.

## 1. Strong overlap: the same material is taught twice

| New lesson (PR #13) | Existing lesson | Sim. | What is repeated | Suggested fix |
|---|---|---|---|---|
| `gpu-sync-and-recovery` | `gpu-command-submission` | 0.42 | The wrap-safe sequence-number comparison (`(int32_t)(a - b)`), with code in both lessons; `dma_fence`; job timeouts; escalating context, engine and GPU resets; marking the guilty context. Existing sections: "Fences: knowing when work is done" and "Hangs, timeouts and recovery". | Cut those two sections in `gpu-command-submission` to a short overview that points to *CPU–GPU Synchronisation, Error Handling and Recovery*. |
| `lock-free-programming` | `interview-concurrency-questions` | 0.32 | Almost the same SPSC ring buffer: `struct spsc` with `head`/`tail` atomics, relaxed own-index loads, acquire/release publication and free-running indices. There is also a near-duplicate check question (sim. 0.39): "why must the producer store head with release ordering". | Keep the full implementation in `lock-free-programming`. Make the interview section a short model answer that links to it. Replace one of the two check questions. |
| `rt-schedulability-analysis` | `priority-inversion` | 0.38 | Unbounded inversion, priority inheritance, the immediate priority ceiling protocol, and where each is used (OSEK/AUTOSAR, POSIX `PTHREAD_PRIO_INHERIT`/`PROTECT`, FreeRTOS). Two check questions are near-duplicates: Mars Pathfinder (0.43) and the ceiling protocol (0.50). | Let `priority-inversion` keep the concepts and the story. In the schedulability lesson, keep only the blocking term *Bᵢ* and the response-time maths, and link back. Replace the duplicate Mars Pathfinder question. |
| `autoland-architecture` | `arp4754a-arp4761`, `redundancy-and-voting` | 0.45 / 0.29 | Step 2 explains functional hazard assessment again: classification and the 10⁻⁹/10⁻⁷/10⁻⁵ targets. Step 3 quantifies redundancy again. | This repetition is mostly intended, because the lesson is a worked example. It already links to *Redundancy and Voting*. Add a pointer to *ARP4754B and ARP4761A* in step 2 and shorten the explanation of the targets there. |

## 2. Partial overlap: the new lesson goes deeper on a topic an older lesson introduces

In each case, one section of the older lesson is an introduction to the new lesson's subject. Both
lessons should stay. Add a "deeper: …" pointer in the older lesson and a "background: …" pointer in
the new one.

| New lesson | Existing lesson(s) | Sim. | Where they overlap |
|---|---|---|---|
| `gpu-simt-and-occupancy` | `gpu-architecture-overview` | 0.30 | The existing lesson has a whole section, "SIMT execution and occupancy", covering warps, divergence and occupancy limits. |
| `gpu-memory-hierarchy` | `gpu-memory-management` | 0.21 | Unified memory, GPU page faults, migration and replay. The new lesson already points to *GPU Memory: VRAM, GPU MMU and Page Tables*; nothing points back. |
| `coherence-and-barriers` | `caches-and-coherency`, `memory-model-and-atomics` (new) | 0.23 / 0.33 | Hardware coherency and snooping (ACE/CHI vs MESI); ordering DMA against the cache; Arm weak ordering is explained in both new lessons. |
| `cache-aware-programming` | `caches-and-coherency` | — | False sharing: one paragraph in the older lesson, a measured section in the new one. |
| `memory-model-and-atomics` | `volatile-and-mmio`, `interview-c-questions` | 0.22 | The new lesson's opening sections, "volatile is not atomic" and "Where volatile is still right", restate the "what volatile does not guarantee" list in `volatile-and-mmio`. |
| `iommu-and-dma-remapping` | `linux-dma-api` | 0.30 | `linux-dma-api` already explains the IOMMU and SMMU, `dma_addr_t` translation, and the cost of mapping through an IOMMU. The new section "The DMA API does the work" covers the same ground. |
| `linux-virtual-memory` | `memory-for-drivers` | 0.30 | Both have an allocator table (buddy, SLUB/`kmalloc`, `vmalloc`, CMA) and both discuss fragmentation of contiguous allocations. |
| `safety-analysis` | `arp4754a-arp4761`, `firmware-safety-mechanisms`, `iso-26262-fundamentals` | 0.33 / 0.23 / 0.25 | Fault-tree quantification, latent failures and exposure time (ARP lesson); diagnostic coverage (safety-mechanisms lesson); ASIL context. |
| `memory-corruption-debugging` | `swd-and-gdb`, `hardfault-analysis` | 0.22 / 0.27 | Watchpoints and decoding faults. There is a **near-duplicate check question** (0.42): "a global changes value unexpectedly; fastest way to find the writer". |
| `cpp-object-model` | `cpp-zero-cost-abstractions`, `cpp-without-heap-or-exceptions` | 0.34 / 0.27 | RAII and ownership, and alternatives to virtual dispatch. The overlap is small: the older lessons are short and focus on other topics. |
| `system-architecture-method` | `embedded-system-design-interviews` | 0.20 | The same arc in both: requirements, then budgets, then architecture and partitioning, then failure modes and trade-offs. One lesson is about engineering method and the other about interview technique. |

**Low overlap.** These pairs share no more than you would expect from neighbouring topics. Cross-links
are optional:

- `linux-processes-and-scheduler` ↔ `preempt-rt-latency`: real-time scheduling classes. The new lesson
  already says "see *Real-Time Linux*".
- `concurrency-bug-debugging` ↔ `kernel-locking`, `priority-inversion`, `interview-debugging-scenarios`:
  lockdep and deadlock.
- `performance-profiling` ↔ `kernel-debugging-tracing`, `interrupt-latency`: ftrace vs perf, and cycle
  counters.
- `linux-power-management` ↔ `soc-power-clocks-resets`, `power-thermal-management`, `low-power-design`:
  power domains and DVFS, at different layers.
- `ub-aliasing-lifetime` ↔ `integer-types-and-promotion`, `interview-c-questions`: these mention UB
  once or twice; the new lesson treats it in depth.
- `debugging-methodology` ↔ `interview-debugging-scenarios`: method vs practice scenarios.

**No meaningful overlap:** `cpu-microarchitecture`, `fixed-and-floating-point`, `performance-math`,
`gpu-performance-analysis`.

## 3. Cross-reference problems found along the way

Where a new lesson refers to another lesson, it names that lesson's title in italics in the prose. No
lesson has a slug link. Eight of those references, to six different titles, do not match a lesson title exactly:

| Lesson | Reference | Problem |
|---|---|---|
| `debugging-methodology` | *Hardware/Software Co-Debugging* | The target is one of the 7 **planned** lessons and has no content yet. |
| `memory-corruption-debugging`, `fixed-and-floating-point` | *Undefined Behaviour, Aliasing and Object Lifetime* | The actual title is "…, **Strict** Aliasing and Object Lifetime". |
| `gpu-sync-and-recovery` | *Cache Coherency, Barriers and DMA Ordering* | No lesson has this title. It most likely means "Cache Coherence, MESI and Memory Barriers" (`coherence-and-barriers`). |
| `performance-math`, `performance-profiling` | *CPU Microarchitecture* | No lesson has this title. The intended lesson is "Pipelines, Branch Prediction and Out-of-Order Execution" (`cpu-microarchitecture`). |
| `performance-math` | *SIMT, Warps and Occupancy* | The actual title is "SIMT **Execution**, Warps and Occupancy". |
| `cache-aware-programming` | *Linker Scripts* lesson | The actual title is "Linker Scripts and the Memory Map". This one is close enough to find. |

None of the overlapping older lessons in §1–§2 links forward to the new lessons.

## 4. Overlap that the PR #13 merge already resolved

Both `main` (PRs #10–#12) and PR #13 wrote these four lessons. The PR keeps its own version of each, as
recorded in ADR-029, and `main`'s versions stay in git history. They are listed here only for
completeness.

- `deterministic-scheduling-wcet`: moved from the Avionics track to Real-Time, Safety and Architecture.
  `main`'s Avionics check for it was dropped.
- `redundancy-and-voting`
- `arp4754a-arp4761`: retitled "ARP4754B and ARP4761A".
- `senior-behavioural-interviews`

## 5. Overlap still to come

The planned lesson `systems-data-structures` lists ring buffers in its summary. Once it is written, the
SPSC ring would be taught a third time, after `interview-concurrency-questions` and
`lock-free-programming`. When it is written, it should link to `lock-free-programming` for the
concurrent version rather than repeat it.

## Suggested follow-up, in priority order

1. Remove the four near-duplicate check questions: Mars Pathfinder, the ceiling protocol, SPSC release
   ordering, and the watchpoint question.
2. Shorten the repeated sections in the four strong-overlap pairs (§1) to a summary plus a pointer.
3. Fix the mismatched title references (§3).
4. Add a "Related lessons" line to each pair in §2, in both directions.

## Resolution (2026-12-21, after PR #13 was merged)

All four follow-ups above were done. Lessons now link to each other with real links, and a unit test keeps
those links valid.

**1. Near-duplicate check questions.** The four listed were replaced with questions on material only their
lesson teaches. In `rt-schedulability-analysis`, the Mars Pathfinder question became one on an incomplete
task model, and the ceiling question became a worked *B*₁ calculation. In
`interview-concurrency-questions`, SPSC release ordering became the policy for a full queue. In
`memory-corruption-debugging`, the watchpoint question became one on what a crash inside `free()` means.

Re-running the question comparison over **all** pairs, not only those involving PR #13, found 16 more
near-duplicates between older lessons. One question in each pair was replaced:

| Kept | Replaced in |
|---|---|
| `pointers-and-memory-layout` (struct `sizeof`) | `interview-c-questions` (static locals) |
| `bit-manipulation` (`1u << 31`) | `interview-c-questions` (macro expansion) |
| `priority-inversion` (inheritance) | `interview-concurrency-questions` (FromISR priority limit) |
| `memory-model-and-atomics` (store buffering) | `coherence-and-barriers` (directories vs snooping) |
| `mmu-and-virtual-memory` (TLB maintenance) | `coherence-and-barriers` (DSB before WFI) |
| `caches-and-coherency` (DMA buffer alignment) | `dma` (idle-line interrupt) |
| `i2c` (bus recovery) | `interview-debugging-scenarios` (battery drain: measure first) |
| `linux-device-model` (`-EPROBE_DEFER`) | `platform-drivers` (why platform devices exist) |
| `queues-and-semaphores` (mutex vs binary semaphore) | `concurrency-bug-debugging` (a delay that changes nothing) |
| `can-fd-and-xl` (135-bit CAN frame) | `vehicle-ee-architecture` (Ethernet hop time) |
| `uds-diagnostics` (response pending 0x78) | `can-bootloader-flashing` (consuming the programming request) |
| `gpu-architecture-overview` (latency hiding) | `gpu-simt-and-occupancy` (bytes in flight per thread) |
| `gpu-command-submission` (barrier before doorbell) | `gpu-sync-and-recovery` (why posted writes may pass reads) |
| `watchdogs` (window watchdog) | `firmware-safety-mechanisms` (logical supervision) |
| `cortex-m-overview` (`EXC_RETURN`) | `hardfault-analysis` (stacking faults) |
| `bootloaders-and-ota` (anti-rollback) | `firmware-signing-and-security` (attestation nonce) |

The `gpu-command-submission` fence question was also replaced (oversubscription of hardware queue slots),
because its section now points to `gpu-sync-and-recovery`. After the changes, no pair of the 680 questions
scores above 0.51. The 11 pairs between 0.40 and 0.51 were read one by one: they share a topic but test
different facts (for example, flash wait states versus PLL arithmetic, or a FFI definition versus the
mechanisms that provide it).

**2. Strong overlaps.**

- `gpu-command-submission`: the fence and hang sections are now short overviews that link to
  `gpu-sync-and-recovery`.
- `interview-concurrency-questions`: the SPSC section is now a model answer with the points to make,
  linking to `lock-free-programming` for the code. Its priority-inversion answer links to
  `priority-inversion` and `rt-schedulability-analysis`.
- `rt-schedulability-analysis`: the blocking section keeps only *Bᵢ* per protocol and links to
  `priority-inversion` for the mechanisms. "Debug this" no longer retells Mars Pathfinder (that story
  stays in `priority-inversion`). The new case is a task set whose analysis omitted the CAN ISR and
  tick release jitter. The response-time figures (τ3: 3 → 7 → 10 → 11 → 12 → 15) were computed with
  the lesson's own algorithm and checked by hand.
- `autoland-architecture`: step 2 points to the ARP lesson for the classification scheme and targets,
  instead of restating them.

**3. Title references.** All 24 in-prose references to other lessons are now links with the exact current
title. The reference to the planned co-debugging lesson stays as text, with its full title, and says the
lesson is planned.

**4. Partial overlaps.** 25 "Background" and "Going deeper" pointers were added at the overlapping
sections, covering every pair in §2 in both directions.

**Guard.** `tests/unit/lesson-links.test.ts` checks every `/lessons/<slug>#<section>` link. Each link must
reach a hand-written lesson, use its exact title and name a section that exists. The test also fails on a
link it cannot parse.

**Not changed.** The low-overlap pairs in §2 got no links. §5 still applies: when
`systems-data-structures` is written, it should link to `lock-free-programming` instead of teaching the
SPSC ring a third time.
