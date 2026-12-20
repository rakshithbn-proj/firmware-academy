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
      question: "Under the immediate priority ceiling protocol, what is the worst-case blocking of a task?",
      choices: [
        "Unbounded",
        "The sum of all lower-priority critical sections",
        "At most one critical section: the longest of any lower-priority task on a resource whose ceiling is at least the task's priority",
        "Zero, because ceilings remove blocking",
      ],
      answerIndex: 2,
      explanation: "Raising the holder to the ceiling at lock time prevents chained blocking and deadlock. Priority inheritance can chain blocking across several resources.",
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
      question: "What went wrong on Mars Pathfinder in 1997?",
      choices: [
        "A stack overflow in the lander software",
        "Unbounded priority inversion: a low-priority task held a mutex the high-priority bus task needed while medium-priority tasks ran; the mutex had priority inheritance disabled, and the watchdog reset the system",
        "A floating-point conversion overflow",
        "A radiation-induced bit flip",
      ],
      answerIndex: 1,
      explanation: "JPL reproduced it on a ground replica with tracing and uploaded a fix enabling priority inheritance on that mutex.",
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
};
