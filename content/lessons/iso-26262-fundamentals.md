## What ISO 26262 is for

ISO 26262 is the functional-safety standard for road vehicles. It addresses hazards caused by
**malfunctioning E/E systems**: random hardware faults and systematic faults (specification and
software bugs). It doesn't make a product safe on its own. It defines a lifecycle and the evidence you
must produce so that the residual risk is acceptable.

## Item definition and HARA

You start with the **item**: a vehicle-level function such as "electric power steering" or "brake
lights", with its boundaries and interfaces. Then comes the **Hazard Analysis and Risk Assessment
(HARA)**:

1. List **malfunctioning behaviours** (for example "unintended steering torque", "loss of assist").
2. Combine each with **operational situations** (highway at speed, parking, wet road).
3. Rate each hazardous event on three scales:

| Parameter | Scale | Meaning |
|---|---|---|
| **S** Severity | S0–S3 | S3 = life-threatening or fatal injuries likely |
| **E** Exposure | E0–E4 | E4 = situation occurs in most drives (high probability) |
| **C** Controllability | C0–C3 | C3 = difficult or impossible for most drivers to avoid harm |

4. Look up the **ASIL** (Automotive Safety Integrity Level) in the standard's table: **QM, A, B, C,
   D**, with D the most demanding. A handy rule that reproduces the table for S1–S3/E1–E4/C1–C3:
   **S + E + C = 10 → D, 9 → C, 8 → B, 7 → A, ≤ 6 → QM**. Any parameter at 0 gives QM.

**Example**: "unintended full steering torque at highway speed": S3 (fatal crash likely), E4 (highway
driving is common), C3 (most drivers can't correct a sudden full-torque input) → 3+4+3 = 10 → **ASIL D**.

## From safety goals to software requirements

Each hazardous event gets a **safety goal**, a top-level requirement with an ASIL, a **safe state** and a
**fault-tolerant time interval (FTTI)**. For example: *"Avoid unintended steering torque greater than X Nm
(ASIL D); safe state: assist off; FTTI 50 ms."*

The requirements are then refined and traced downwards:

```
Safety goal (vehicle)
  └─ Functional safety requirements (functional safety concept: what must happen)
       └─ Technical safety requirements (technical safety concept: how, at system level)
            ├─ Hardware safety requirements   (diagnostic coverage, metrics such as SPFM/LFM/PMHF)
            └─ Software safety requirements   (monitors, plausibility checks, reactions)
```

Every requirement inherits an ASIL and must be **traceable** both ways, to its parent and to the design
and tests that satisfy it. Detection time plus reaction time must fit inside the FTTI.

## ASIL decomposition

A high-ASIL requirement can be split across **redundant, sufficiently independent** elements. The
standard allows, for example:

- ASIL D → **C(D) + A(D)**, **B(D) + B(D)**, or **D(D) + QM(D)**
- ASIL C → B(C) + A(C) or C(C) + QM(C)
- ASIL B → A(B) + A(B) or B(B) + QM(B)

The letter in brackets records the original ASIL, because integration and independence still have to be
argued at that level. Decomposition is only valid if a dependent-failure analysis shows that the parts
can't fail together (shared clock, shared supply, the same software bug).

A classic firmware example: the main control path is developed to ASIL B(D), and an independent monitor
(for example a separate core or a "safety MCU" checking plausibility and able to cut torque) is developed
to ASIL B(D).

**Going deeper:** the analyses that support an ASIL argument, FMEA, FTA and FMEDA with its hardware metrics, are in [Safety Analysis: FMEA, FTA, FMEDA and Diagnostic Coverage](/lessons/safety-analysis).

## Freedom from interference

When software of different ASILs (or QM software) shares one ECU, you must show that lower-ASIL parts
**cannot corrupt** higher-ASIL parts. Otherwise *everything* must be developed to the highest ASIL.
Interference comes in three kinds:

- **Spatial**: memory corruption. Mitigate with an MPU/MMU, separate stacks and partitioning.
- **Temporal**: timing. A QM task overrunning and starving an ASIL task. Mitigate with timing
  protection, watchdogs and deadline monitoring.
- **Communication**: corrupted, lost, delayed or repeated messages. Mitigate with E2E protection
  (counters, CRCs, timeouts).

## Where firmware engineers meet the standard

- Part 6 (software): coding guidelines (typically MISRA C), architectural design, unit
  verification with structural coverage (statement, branch and, at ASIL D, MC/DC recommended), and
  verification of the software safety requirements.
- Safety mechanisms you implement: RAM/flash tests and ECC handling, program-flow monitoring, watchdogs,
  plausibility checks, safe-state handling.
- Tool confidence: compilers, static analysers and test tools need a qualification argument (Part 8).

## References

- ISO 26262:2018, *Road vehicles — Functional safety*, Parts 1–12; especially Part 3 (concept phase: item definition, HARA, safety goals), Part 6 (software) and Part 8 (supporting processes, tool confidence).
- ISO 26262-9:2018, *ASIL-oriented and safety-oriented analyses* (ASIL decomposition, dependent-failure analysis).
- ISO 26262-6:2018, Annex D, *Freedom from interference between software elements*.
