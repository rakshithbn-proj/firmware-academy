import type { QuizQuestion } from "../../schema";

export const realtimeSafetyArchitectureQuizzes: Record<string, QuizQuestion[]> = {

  "rt-schedulability-analysis": [
    {
      question: "Three tasks have total utilisation 0.833, above the Liu and Layland bound of 0.780 for n = 3. What can you conclude?",
      choices: [
        "The set is unschedulable under rate-monotonic priorities",
        "Nothing yet: the bound is sufficient, not necessary, so run exact response-time analysis",
        "It is schedulable only under EDF",
        "Lower the clock speed",
      ],
      answerIndex: 1,
      explanation: "In the lesson, the set (1,4), (2,6), (3,12) fails the bound, but RTA gives R3 = 10 ≤ 12, confirmed by simulation.",
    },
    {
      question: "In response-time analysis, why does task i's interference from a higher-priority task j use ⌈(w + Jⱼ)/Tⱼ⌉ · Cⱼ?",
      choices: [
        "Because j runs exactly once",
        "j can be released, and pre-empt i, once per period within the window w, and release jitter lets one more release fall inside it",
        "To account for context-switch time",
        "Because i blocks j",
      ],
      answerIndex: 1,
      explanation: "The ceiling counts releases of j that can occur while i is pending, from the critical instant. The equation is iterated to a fixed point.",
    },
    {
      question: "τ1 = (C 2, T 5) and τ2 = (C 4, T 7), with deadlines equal to periods. U = 0.971. Which statement is correct?",
      choices: [
        "Both rate-monotonic and EDF meet all deadlines",
        "Rate-monotonic misses τ2's first deadline at t = 7; EDF meets all deadlines because U ≤ 1",
        "Neither can schedule it",
        "Only rate-monotonic can schedule it",
      ],
      answerIndex: 1,
      explanation: "Under RM, τ2 gets 3 units before τ1's second release and is still 1 unit short at t = 7. EDF is optimal on one core: with D = T, U ≤ 1 suffices.",
    },
    {
      question: "Immediate ceiling protocol. τ1 (highest priority) shares resource R1 with τ2, whose critical section on R1 lasts 2 ticks. τ2 and τ3 share R2, which τ1 never uses; τ3 holds R2 for up to 4 ticks. What is B1?",
      choices: [
        "4 ticks: the longest critical section of any lower-priority task",
        "6 ticks: one critical section per lower-priority task",
        "2 ticks: only resources whose ceiling is at least τ1's priority can block τ1, and R2's ceiling is τ2's priority",
        "0 ticks, because ceilings remove blocking",
      ],
      answerIndex: 2,
      explanation: "τ3 holding R2 runs at R2's ceiling (τ2's priority), so τ1 still pre-empts it. Only τ2's 2-tick section on R1, whose ceiling is τ1's priority, can delay τ1, and at most once per release.",
    },
    {
      question: "Why do many safety-critical systems prefer fixed-priority (or cyclic) scheduling to EDF despite EDF's higher utilisation bound?",
      choices: [
        "EDF cannot be implemented on microcontrollers",
        "Under overload, fixed priority sheds the lowest-priority work predictably, while EDF can cascade misses across many tasks; fixed priority is also simpler to analyse and certify",
        "EDF needs a GPU",
        "Fixed priority always uses less CPU",
      ],
      answerIndex: 1,
      explanation: "Predictable degradation matters more than the last 30 % of utilisation. Linux SCHED_DEADLINE adds a constant bandwidth server to give EDF isolation.",
    },
    {
      question: "Response-time analysis said R3 = 10 for a 12-tick deadline, and utilisation is 93 %, yet τ3 misses its deadline on the bench under heavy CAN traffic. What is the most likely explanation?",
      choices: [
        "Utilisation below 100 % guarantees schedulability, so the trace must be wrong",
        "The task model is missing inputs, such as the CAN ISR as the highest-priority load and tick-driven release jitter; with them included, the analysis shows the miss",
        "Response-time analysis is only approximate for three tasks",
        "τ3's priority should be raised because it is the most important task",
      ],
      answerIndex: 1,
      explanation: "Utilisation ≤ 1 is only necessary. With a 1-tick ISR every 10 ticks and 1 tick of jitter on τ1 and τ2, τ3's iteration goes 3 → 7 → 10 → 11 → 12 → 15, past its deadline.",
    },
  ],

  "deterministic-scheduling-wcet": [
    {
      question: "Tasks with periods 10, 20, 40 and 40 ms (largest WCET 5 ms, D = T) are scheduled by a cyclic executive. Why is a 20 ms minor frame invalid?",
      choices: [
        "20 does not divide 40",
        "The constraint 2f − gcd(f, T) ≤ D fails for the 10 ms task: 40 − 10 = 30 > 10",
        "20 ms is shorter than the largest WCET",
        "Minor frames must be prime",
      ],
      answerIndex: 1,
      explanation: "The third Baker–Shaw condition ensures a full frame lies between each job's release and deadline. In the lesson, f = 10 and f = 5 are valid, while 8, 20 and 40 are not.",
    },
    {
      question: "What is the main strength of a cyclic executive compared with a pre-emptive RTOS?",
      choices: [
        "It handles aperiodic events with low latency",
        "Its timing is deterministic by construction: a static table, no pre-emption or blocking, known jitter, and simple verification",
        "Adding tasks is easy",
        "It needs no timer",
      ],
      answerIndex: 1,
      explanation: "The price is brittleness: new tasks or periods mean rebuilding the table, and aperiodic events must be polled.",
    },
    {
      question: "In the lesson's measurement, the same routine took about 21 µs with a warm cache and 91–96 µs with a cold cache. What does this imply for WCET by measurement?",
      choices: [
        "Measure only warm runs, which are typical",
        "Measurements must force worst-case conditions (cold caches, longest paths, maximum interrupt load), and a margin is still needed because the measured maximum only bounds what was tested",
        "Caches make WCET impossible to measure",
        "Use the average time as the WCET",
      ],
      answerIndex: 1,
      explanation: "Cache state alone changed the time by more than 4×, and the measured maximum varied between identical experiments.",
    },
    {
      question: "What does static WCET analysis need in order to produce a safe, tight bound?",
      choices: [
        "Only the source code",
        "The binary, loop bounds (automatic or annotated), and an accurate model of the processor's pipeline and caches; predictable hardware gives tight bounds",
        "A GPU",
        "A long soak test",
      ],
      answerIndex: 1,
      explanation: "Tools such as aiT use abstract interpretation to classify cache accesses and ILP to find the longest path. Complex out-of-order cores give pessimistic or no bounds.",
    },
    {
      question: "A task's WCET was established with one core active. Why is it invalid once other cores run, and what does AMC 20-193 expect?",
      choices: [
        "It stays valid because cores are independent",
        "Shared caches, interconnect and memory create interference; the applicant must identify interference channels and show budgets hold under worst-case interference, through mitigation and measurement with stressors",
        "Only the clock frequency changes",
        "AMC 20-193 forbids multicore processors",
      ],
      answerIndex: 1,
      explanation: "In the lesson, cold-cache runs slowed by about 1.7× on average when three other cores streamed memory. Data that stayed in private L2 was unaffected.",
    },
    {
      question: "Which mitigation directly limits how much DRAM traffic a non-critical core can generate per period?",
      choices: [
        "Cache way locking",
        "Memory-bandwidth regulation (MemGuard-style budgets or Arm MPAM bandwidth controls)",
        "Raising the critical task's priority",
        "Increasing the stack size",
      ],
      answerIndex: 1,
      explanation: "Bandwidth budgets throttle a core once it exceeds its allocation. Cache partitioning addresses a different channel: eviction in shared caches.",
    },
  ],

  "safety-analysis": [
    {
      question: "What is the key difference between FMEA and FTA?",
      choices: [
        "FMEA is quantitative and FTA is not",
        "FMEA is bottom-up (each failure mode → its effects); FTA is top-down (a hazard → the combinations of failures that cause it)",
        "They are the same method under different names",
        "FTA is only for software",
      ],
      answerIndex: 1,
      explanation: "They complement each other: FMEA finds unforeseen failure modes, while FTA shows which combinations matter and supports probability targets.",
    },
    {
      question: "A fault tree's minimal cut sets are {gate driver} and {MCU, watchdog}. What does the first one tell you?",
      choices: [
        "The gate driver is the most reliable part",
        "It is a single-point failure: that one event alone causes the hazard, which is usually unacceptable for severe hazards",
        "The tree is wrong",
        "The MCU is redundant",
      ],
      answerIndex: 1,
      explanation: "A cut set of order one means no redundancy protects against that failure. Catastrophic hazards normally require that no single failure causes them.",
    },
    {
      question: "What are the ISO 26262-5 SPFM and LFM targets for ASIL D?",
      choices: [
        "SPFM ≥ 90 %, LFM ≥ 60 %",
        "SPFM ≥ 97 %, LFM ≥ 80 %",
        "SPFM ≥ 99 %, LFM ≥ 90 %",
        "SPFM ≥ 99.9 %, LFM ≥ 99 %",
      ],
      answerIndex: 2,
      explanation: "ASIL B is 90 %/60 % and ASIL C is 97 %/80 %. The PMHF target for ASIL D is below 10⁻⁸ per hour.",
    },
    {
      question: "An element has 60 FIT, 30 % safe failures and a safety mechanism with 60 % residual-fault coverage. What is its residual failure rate?",
      choices: ["24 FIT", "16.8 FIT", "42 FIT", "7.2 FIT"],
      answerIndex: 1,
      explanation: "Non-safe = 60 × 0.7 = 42 FIT; residual = 42 × (1 − 0.6) = 16.8 FIT. In the lesson this one row was most of the 21.15 FIT total.",
    },
    {
      question: "Two redundant channels each fail at 10⁻⁶ per hour. Why is their combined failure probability not 10⁻¹² per hour in practice?",
      choices: [
        "Because failure rates add",
        "Common-cause failures (shared power, clock, design errors, environment) hit both channels at once; with a 5 % beta factor the pair fails at about 5 × 10⁻⁸ per hour",
        "Because the channels are tested",
        "Because 10⁻¹² is below measurement accuracy",
      ],
      answerIndex: 1,
      explanation: "The common-cause term dominates by orders of magnitude. Independence must be argued through dependent-failure or common-cause analysis.",
    },
    {
      question: "Why is a claimed 99 % diagnostic coverage invalid when the same single-core MCU recomputes a value in a second task and compares it?",
      choices: [
        "Software comparisons are too slow",
        "Both copies share the core, clock, power, memory, inputs and compiler, so many faults corrupt both identically and the comparison passes",
        "The comparison should use floating point",
        "Coverage must be exactly 100 %",
      ],
      answerIndex: 1,
      explanation: "Use lockstep cores or an independent monitoring MCU (as in the E-Gas concept), diverse algorithms, and fault injection to justify coverage.",
    },
  ],

  "system-architecture-method": [
    {
      question: "Which requirement is written in a verifiable form?",
      choices: [
        "The ECU shall respond quickly to the brake pedal",
        "When brake pedal travel exceeds 5 mm, the ECU shall command brake pressure within 50 ms",
        "The ECU should be as safe as possible",
        "The ECU shall use a modern processor",
      ],
      answerIndex: 1,
      explanation: "It has a trigger, a response and a measurable limit (the EARS event-driven pattern). Vague adjectives can't be verified.",
    },
    {
      question: "Five unsynchronised periodic stages, with (period, worst response) in ms of (2, 0.5), (5, 1), (10, 4), (5, 1) and (1, 0.5), communicate through latest-value buffers. What is the worst-case end-to-end latency?",
      choices: ["7 ms", "15 ms", "30 ms", "23 ms"],
      answerIndex: 2,
      explanation: "The sum of (T + R) is 30 ms, because an event can just miss each stage's sampling instant. Event-chaining the control task and the command frame removes 15 ms of period terms.",
    },
    {
      question: "In the latency example, the periods contribute 23 ms of the 30 ms worst case. What is the most effective way to cut the latency?",
      choices: [
        "Optimise the control algorithm",
        "Synchronise or event-chain the stages so data doesn't wait for the next periodic sample",
        "Use a faster CAN bit rate only",
        "Add more margin to the requirement",
      ],
      answerIndex: 1,
      explanation: "Sampling delays dominate unsynchronised chains. Faster computation shrinks only the R terms.",
    },
    {
      question: "Why should a safety requirement (such as meeting ASIL D) not be a weighted criterion in a trade study?",
      choices: [
        "Safety is hard to score",
        "It is a constraint: options that cannot meet it must be eliminated first, and only the survivors are traded on cost, schedule and power",
        "Weights must add up to one",
        "Safety is always weighted highest anyway",
      ],
      answerIndex: 1,
      explanation: "In the lesson's matrix, halving the safety weight flipped the winner to an option that probably can't reach ASIL D, which shows why it must be a gate, not a weight.",
    },
    {
      question: "Which function most clearly belongs in hardware rather than software?",
      choices: [
        "A diagnostic logging service",
        "An over-current shut-off that must act within microseconds, independently of firmware faults",
        "A configuration menu",
        "A communication protocol that changes often",
      ],
      answerIndex: 1,
      explanation: "Hardware is chosen for determinism below software's guarantees, throughput, or independence from software faults. Flexibility favours software.",
    },
    {
      question: "What is backward traceability (from code to requirements) used for?",
      choices: [
        "Speeding up compilation",
        "Showing every piece of code exists to satisfy a requirement, which finds dead or unintended code",
        "Generating requirements from code",
        "Reducing test effort to zero",
      ],
      answerIndex: 1,
      explanation: "Forward traceability shows each requirement is implemented and verified. Backward traceability shows nothing unintended was added, which DO-178C requires explicitly.",
    },
  ],

  "autoland-architecture": [
    {
      question: "Why can a conventional CAT III autoland be fail-passive, while an emergency autoland for an incapacitated pilot must be fail-operational?",
      choices: [
        "Emergency autoland flies faster",
        "A fail-passive system disconnects safely on a failure and the pilot takes over; with no pilot able to take over, the function itself must keep working after a failure",
        "Fail-passive systems are not certifiable",
        "Emergency autoland uses ILS",
      ],
      answerIndex: 1,
      explanation: "This one observation drives the whole architecture: command/monitor lanes for erroneous output, plus redundancy that survives a failure.",
    },
    {
      question: "A single command/monitor pair has lanes failing at 10⁻⁴ per hour. How does its probability of losing the function compare with one lane?",
      choices: [
        "Much lower, about 10⁻⁸",
        "About twice as high (2 × 10⁻⁴), because a failure of either lane disengages it",
        "The same",
        "Zero, because the monitor catches every failure",
      ],
      answerIndex: 1,
      explanation: "Command/monitor gives fail-safe behaviour, not availability. Triplex or dual-dual is needed to survive a failure.",
    },
    {
      question: "Triplex lanes at 10⁻⁵ per hour give about 3 × 10⁻¹⁰ loss probability per hour assuming independence. What happens with a 1 % common-cause fraction?",
      choices: [
        "It stays about 3 × 10⁻¹⁰",
        "It rises to about 10⁻⁷, dominated by common cause, so independence becomes the real design problem",
        "It falls to 10⁻¹²",
        "It becomes exactly 10⁻⁹",
      ],
      answerIndex: 1,
      explanation: "β × λ = 10⁻⁷ swamps the independent term. Separate power, antennas and wiring, plus dissimilar designs, are needed to justify a tiny β.",
    },
    {
      question: "Why is a complex route planner often paired with a simple monitor in a higher-assurance partition?",
      choices: [
        "To make the planner faster",
        "The complex planner is hard to assure at DAL A; a simple DAL A checker verifies its output against terrain clearance, runway suitability and performance limits, and rejects unsafe plans",
        "Monitors are required by ARINC 429",
        "To save memory",
      ],
      answerIndex: 1,
      explanation: "This doer–checker pattern also appears in autonomous vehicles and robots, where the planner can't be fully verified.",
    },
    {
      question: "In fault-injection testing, one antenna-cable fault removes both GNSS receivers. Which analysis should have found this?",
      choices: [
        "Worst-case execution time analysis",
        "Common-cause analysis (common mode and zonal analysis), because both receivers shared one antenna",
        "A unit test of the GNSS driver",
        "Stack usage analysis",
      ],
      answerIndex: 1,
      explanation: "A fault tree assuming two independent receivers misses the shared antenna. Common-cause analysis tests that independence assumption.",
    },
    {
      question: "Which evidence demonstrates that touchdown performance meets its statistical requirement?",
      choices: [
        "One successful flight test",
        "Monte Carlo simulation of thousands of approaches across wind, turbulence, sensor errors, weight and runway conditions, validated by flight test",
        "Code review of the flare law",
        "MC/DC coverage alone",
      ],
      answerIndex: 1,
      explanation: "Structural coverage shows the code was tested; it doesn't show landing performance. Dispersion requirements need statistical evidence.",
    },
  ],
  "gpu-subsystem-architecture": [
    {
      question: "In the 'mechanism in firmware, policy in the kernel' split for GPU scheduling, which of these belongs to the kernel driver?",
      choices: [
        "Noticing doorbell writes and picking the next queue for an engine",
        "Deciding each process's priority and quota, and authorising context creation",
        "Saving engine context state during preemption",
        "Running the microsecond DVFS control loop",
      ],
      answerIndex: 1,
      explanation:
        "Firmware implements the fast mechanisms close to the hardware: doorbells, queue selection, preemption and DVFS. The kernel holds authority and policy: who may create contexts, at what priority and with which limits. It can change those without touching firmware.",
    },
    {
      question: "Why should the full-device reset and firmware reload be performed by the kernel driver rather than by the GPU firmware?",
      choices: [
        "Firmware cannot write to registers",
        "Because firmware itself can hang or crash: the layer that recovers must not depend on the layer that failed",
        "Because resets are faster from the host",
        "Because PCIe forbids firmware-initiated resets",
      ],
      answerIndex: 1,
      explanation:
        "Firmware handles context and engine resets because it knows what is running and can act fast. But if the firmware is the thing that hung, only an independent watchdog in the kernel can notice and reset it with a function-level reset and a reload.",
    },
    {
      question: "A driver sets a new `priority` field (added in interface 3.1) in every submit message. The fleet runs firmware 3.0, which accepts the larger message. What happens, and what is the driver's bug?",
      choices: [
        "The firmware crashes on the unknown field",
        "Firmware ignores the unknown bytes and schedules at the default priority. The driver should have gated the feature on the negotiated minor version or a feature bit",
        "Firmware reads the priority correctly because the struct is bigger",
        "The message is rejected, so no work runs",
      ],
      answerIndex: 1,
      explanation:
        "Size-prefixed, append-only messages let old firmware accept new layouts safely, but only the negotiated version says which fields the peer understands. A feature must be enabled only when the session supports it, or reported as unavailable.",
    },
    {
      question: "The latency target says batch work must be preempted within 1 ms, but measured context-save time for a full compute workload is 800 µs. What is the architect's best response?",
      choices: [
        "Accept it: 800 µs is under 1 ms",
        "Treat the budget as not closed (no margin for the decision, the restore and variation) and give the latency class reserved engines or a partition, or limit what batch jobs may occupy",
        "Lower the hang-detection timeout",
        "Move the scheduler into the kernel",
      ],
      answerIndex: 1,
      explanation:
        "The budget must include the scheduling decision, the save, the restore of the new context and worst-case variation. 800 µs of save alone leaves no margin. Budgets drive partitioning: reserve resources for the latency class instead of relying on preemption.",
    },
    {
      question: "One application's shader keeps hanging the GPU, and each time the driver recovers by resetting. What should the design add so other users are not disrupted repeatedly?",
      choices: [
        "A longer hang timeout",
        "Ban the guilty context after repeated hangs (its submissions fail with an error), and complete its lost work's fences with an error",
        "Reset the whole GPU more often",
        "Disable preemption",
      ],
      answerIndex: 1,
      explanation:
        "Containment includes stopping repeat offenders. Banning the context ends the reset loop, and error-completed fences tell the runtime what happened so it can report or rebuild state.",
    },
    {
      question: "Why does giving each GPU context its own page tables (tagged with an address-space ID) matter for recovery, not only for security?",
      choices: [
        "It makes memory allocation faster",
        "A bad access faults only that context, and the fault report identifies it, so the driver can kill the culprit instead of resetting the device",
        "It removes the need for a GPU MMU",
        "It lets contexts share data without synchronisation",
      ],
      answerIndex: 1,
      explanation:
        "Isolation turns a wild write that could corrupt everyone into a fault attributed to one context. That attribution is what makes the smallest-scope recovery possible.",
    },
  ],
};
