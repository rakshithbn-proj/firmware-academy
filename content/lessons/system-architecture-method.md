## The idea

A system architecture is a set of decisions that are expensive to change: how functions are split
between hardware and software, how components talk, where redundancy goes, and how budgets are
allocated. A **defensible** architecture is one where every major decision traces back to a requirement
and was chosen over named alternatives for stated reasons, with budgets that close and a verification
plan for each claim.

The method, which ARP4754B (aerospace), ISO 26262 (automotive) and systems engineering generally
share:

1. **Needs to requirements.** Capture stakeholder needs, operating context and constraints. Write
   verifiable system requirements, including the non-functional ones: timing, safety, security,
   availability, power, cost.
2. **Functional architecture.** *What* the system does: functions and the data flowing between them,
   with no technology yet.
3. **Logical architecture.** *How*, in technology-neutral terms: components, their responsibilities and
   interfaces, redundancy patterns, modes and states.
4. **Physical architecture.** *With what*: allocate logical components to processors, FPGAs, ASICs,
   software partitions, buses and connectors.
5. **Budgets and interfaces.** Allocate timing, memory, bandwidth, power and failure-rate budgets, and
   define every interface in an interface control document (ICD).
6. **Decisions and traceability.** Record each trade-off as a decision with its alternatives. Trace
   requirements down to design, code and tests, and back up.
7. **Verification plan.** For each requirement: test, analysis, inspection or demonstration, and at
   which level.

## Why it matters

Staff-level interviews are mostly this: "design a flight management system", "design the firmware for
a battery management system", "design a GPU power-management controller". Interviewers watch whether
you clarify requirements before drawing boxes, quantify budgets, consider failure modes, and know how to
verify the result. The same skill drives real programmes: most expensive late changes come from
requirements and architecture mistakes, not coding errors.

**Related:** [Approaching Embedded System Design Interviews](/lessons/embedded-system-design-interviews) uses the same arc (requirements, budgets, partitioning, failure modes) under interview time limits. This lesson is the engineering method behind it.

## Requirements that can be verified

A useful pattern is **EARS** (Easy Approach to Requirements Syntax):

| Pattern | Template | Example |
|---|---|---|
| Ubiquitous | The ⟨system⟩ shall ⟨response⟩. | The ECU shall log every diagnostic trouble code with a timestamp. |
| Event-driven | When ⟨trigger⟩, the ⟨system⟩ shall ⟨response⟩. | When the brake pedal travel exceeds 5 mm, the ECU shall command brake pressure within 50 ms. |
| State-driven | While ⟨state⟩, the ⟨system⟩ shall ⟨response⟩. | While in degraded mode, the ECU shall limit vehicle deceleration to 0.3 g. |
| Unwanted behaviour | If ⟨condition⟩, then the ⟨system⟩ shall ⟨response⟩. | If both pedal sensors disagree by more than 10 % for 20 ms, then the ECU shall enter degraded mode. |
| Optional feature | Where ⟨feature⟩, the ⟨system⟩ shall ⟨response⟩. | Where trailer braking is fitted, the ECU shall … |

Each requirement must be **verifiable** (a number and a condition), **unambiguous**, **necessary**, and
**atomic** (one "shall"). It also needs a **rationale**: why it exists and where its numbers come from.
A requirement without a rationale gets "optimised away" by the next engineer. Derived requirements
(those that come from design decisions rather than from a parent requirement) must be fed back to the
safety process, which DO-178C and ARP4754B require explicitly.

## Budgets that close: end-to-end latency

The requirement above, "within 50 ms of pedal travel", spans five stages that run periodically and
communicate through "latest value" buffers. An event can arrive just after a stage has sampled its input
and wait a full period. So the worst case for an unsynchronised chain is the sum of (period + worst-case
response time) over the stages (Davare et al., 2007):

```c
// A cause-effect chain of periodic stages communicating through "last value" buffers.
// Each stage samples its input at release, so an event can just miss a release and wait a
// full period. Worst-case latency (Davare et al., DAC 2007): sum of (T_i + R_i).
// If a stage is triggered by its predecessor's output (event chaining), its T_i term drops.
struct stage { const char *name; double T, R, bcrt; int triggered; };   /* ms */

double worst_latency(const struct stage *s, int n) {
    double l = 0;
    for (int i = 0; i < n; i++) l += (s[i].triggered ? 0 : s[i].T) + s[i].R;
    return l;
}
```

| Stage | Period *T* | Worst response *R* |
|---|---|---|
| pedal sensor task | 2 | 0.5 |
| CAN frame to ECU | 5 | 1 |
| brake control task | 10 | 4 |
| CAN frame to caliper | 5 | 1 |
| caliper actuator | 1 | 0.5 |

The program printed `periodic chain: best 3.1 ms, worst 30.0 ms`, then `event-chained control: worst
15.0 ms` after making the control task run on frame arrival and sending the command frame as soon as
the result is ready. Three architecture lessons:

- The worst case (30 ms) is **ten times** the best (3.1 ms). A bench test usually sees something near
  the average, so only analysis shows the requirement is met.
- **Sampling, not computing, dominates**: the periods contribute 23 of the 30 ms. Speeding up the control
  algorithm barely helps; synchronising the chain halves the latency.
- The budget has 20 ms of margin against the 50 ms requirement, and that margin is itself an allocation.
  Record who may consume it.

The same method applies to every budget: memory (with growth margin), CPU utilisation per core, bus
load, power and thermal limits, and failure rates allocated from the safety targets down to components.

## Trade studies that survive review

A weighted decision matrix makes the reasoning explicit. Its weakness is that weights are opinions, so
check whether the result is **robust** to them:

```c
int robust_winner(const double score[OPTS][CRIT], const double w[CRIT], double delta) {
    int base = winner(score, w);
    for (int c = 0; c < CRIT; c++)
        for (int sgn = -1; sgn <= 1; sgn += 2) {
            double p[CRIT];
            for (int k = 0; k < CRIT; k++) p[k] = w[k];
            p[c] *= 1.0 + sgn * delta;
            if (winner(score, p) != base) return -1;  /* ranking flips: not robust */
        }
    return base;
}
```

Options for a brake ECU computing platform: single MCU with an external monitor, a lockstep MCU, or dual
dissimilar MCUs. Criteria are safety, cost, schedule and power, weighted 0.4/0.3/0.2/0.1 and scored 1–5.
The program printed `trade study winner: lockstep MCU; robust to +/-20% weights: yes; to +/-50%: no`. The
lockstep option wins 4.0 to 3.8, and halving the safety weight flips the result.

The deeper lesson: **safety shouldn't be a weighted criterion at all.** It is a constraint. First
eliminate every option that cannot meet the required ASIL or DAL. Here, the single MCU with a monitor
probably can't reach ASIL D coverage (see [Safety Analysis: FMEA, FTA, FMEDA and Diagnostic Coverage](/lessons/safety-analysis)). Then trade the survivors on cost, schedule
and power. Write the result as an **architecture decision record**: context, options, decision,
consequences, and what would make you revisit it.

## Partitioning between hardware and software

Put a function in hardware (an FPGA, ASIC block or dedicated peripheral) when it needs:

- determinism or latency below what software can guarantee: PWM generation, protection shut-off
  within microseconds, safety interlocks;
- throughput beyond a CPU's budget: video pipelines, cryptography, DSP filters at high sample rates;
- independence from software faults: a hardware watchdog, a current-limit comparator that trips
  without firmware.

Keep it in software when it needs flexibility, field updates, complex logic or frequent change. Each
choice has certification consequences: FPGAs and ASICs fall under DO-254 in aviation, software under
DO-178C, and both have to be justified.

## Interfaces and traceability

Every interface needs an ICD entry: signals or messages, units, ranges, resolution, rate, timing,
encoding and endianness, ownership, error handling (what the receiver does with a stale, missing or
out-of-range value), and version. Most integration failures are interface failures: the Mars Climate
Orbiter was lost in 1999 because one team produced thruster impulse data in pound-force seconds while
the navigation software expected newton-seconds.

**Traceability** links stakeholder needs → system requirements → software and hardware requirements →
design → code → tests and results. It answers "is every requirement verified?" (forward) and "does every
piece of code exist for a reason?" (backward, which finds dead or unintended code). Tools range from
DOORS and Polarion to plain text with IDs checked in CI. Model-based systems engineering (SysML) keeps
the architecture views and traces in one model.

## Debug this

*Scenario: during integration, a brake ECU meets its 50 ms pedal-to-pressure requirement in 999 of 1,000
bench tests, but one test measured 58 ms. The team proposes re-running the test, since "it passed almost
every time".*

Diagnosis: the bench results sample the latency distribution; they don't bound it. Building the chain
analysis shows this design's worst case is 59 ms. Late in the programme, the control period and the
command-frame period were both raised to 20 ms to save CPU and bus load, and the control task's worst
response grew to 8 ms: 2.5 + 6 + (20 + 8) + (20 + 1) + 1.5 = 59 ms. Nobody re-ran the budget. The 58 ms result is the tail showing up. Fix the
architecture, not the test: event-chain the control task to the sensor frame (removing a period term),
or restore the 10 ms period. Then update the budget, which is the actual verification evidence, and add
a timing test that forces worst-case phasing between the stages.

## Interview answer

> **"How do you approach designing a new embedded system?"**
> "I start with requirements before boxes: who uses it, the operating environment, the key functional
> requirements, and especially the numbers: latency, throughput, availability, safety level, power,
> cost and lifetime. I write the critical ones in a testable form. Then a functional decomposition, and
> a logical architecture where I decide redundancy, modes and interfaces. Then I allocate to hardware
> and software, with explicit criteria for what needs hardware determinism or independence. I close
> budgets with analysis, like end-to-end latency as the sum of period plus response for each
> asynchronous stage, and CPU, memory, bus and power with margins. Major choices get a trade study
> where safety requirements are constraints, not weights, recorded as decision records. I finish with
> the failure analysis and a verification plan for each requirement, and keep traceability in both
> directions so the evidence can be audited."

## References

- SAE ARP4754B, *Guidelines for Development of Civil Aircraft and Systems*, 2023.
- ISO 26262-4:2018, *Product development at the system level*; ISO/IEC/IEEE 15288:2023, *System life
  cycle processes*; ISO/IEC/IEEE 29148:2018, *Requirements engineering*.
- NASA, *Systems Engineering Handbook*, NASA/SP-2016-6105 Rev 2.
- A. Mavin et al., "Easy Approach to Requirements Syntax (EARS)", *IEEE International Requirements
  Engineering Conference*, 2009.
- A. Davare et al., "Period Optimization for Hard Real-time Distributed Automotive Systems", *Design
  Automation Conference (DAC)*, 2007.
- M. Nygard, "Documenting Architecture Decisions" (architecture decision records), 2011.
- NASA, *Mars Climate Orbiter Mishap Investigation Board Phase I Report*, 1999.
