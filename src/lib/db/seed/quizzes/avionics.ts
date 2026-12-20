import type { QuizQuestion } from "../../schema";

export const avionicsQuizzes: Record<string, QuizQuestion[]> = {
  "arinc-653-partitioning": [
    {
      question: "A partition enters an infinite loop during its window. What happens to the other partitions?",
      choices: [
        "They stall until the loop ends",
        "The OS switches partitions at the window boundary anyway; the faulty partition only loses its own time",
        "The whole module resets immediately",
        "They are given the faulty partition's memory",
      ],
      answerIndex: 1,
      explanation: "Temporal partitioning enforces fixed windows within the major frame regardless of partition behaviour.",
    },
    {
      question: "Which port type suits periodic air-data values where only the latest value matters?",
      choices: ["Queuing port", "Sampling port", "Shared global variable", "Blackboard in another partition"],
      answerIndex: 1,
      explanation: "Sampling ports hold the latest message and report validity based on its refresh age.",
    },
    {
      question: "How do two ARINC 653 partitions exchange data?",
      choices: [
        "Through shared global variables",
        "Through ports connected by channels defined in the static configuration",
        "By reading each other's stacks",
        "Through dynamically created sockets",
      ],
      answerIndex: 1,
      explanation: "All inter-partition communication goes through configured ports and channels; memory is isolated.",
    },
    {
      question: "What decides how the system reacts when a partition violates its memory space?",
      choices: [
        "The partition's own code, at run time",
        "Health-monitor tables in the configuration (e.g. warm start, cold start or idle the partition)",
        "The pilot",
        "Nothing: memory violations are impossible",
      ],
      answerIndex: 1,
      explanation: "The Health Monitor applies configured recovery actions at process, partition or module level.",
    },
    {
      question: "Why are processes and ports created only during partition initialisation, not in NORMAL mode?",
      choices: [
        "To save flash",
        "A static resource set keeps the system analysable and certifiable",
        "APEX has no create functions",
        "Because NORMAL mode has no scheduler",
      ],
      answerIndex: 1,
      explanation: "Static allocation removes run-time failure modes and makes timing and memory analysis possible.",
    },
  ],
  "do-178c": [
    {
      question: "Which structural coverage criterion does DO-178C add at DAL A beyond DAL B?",
      choices: ["Statement coverage", "Decision coverage", "MC/DC", "Function coverage"],
      answerIndex: 2,
      explanation: "DAL C requires statement, DAL B adds decision, and DAL A adds modified condition/decision coverage.",
    },
    {
      question: "Coverage analysis finds code that no requirement traces to. What is it?",
      choices: [
        "Acceptable if it compiles",
        "Unintended functionality: either a requirement is missing or the code is dead and must be removed",
        "Automatically DAL E",
        "A tool qualification issue",
      ],
      answerIndex: 1,
      explanation: "Every line must trace upward to a requirement; untraced code is resolved by adding a requirement or removing the code.",
    },
    {
      question: "For the decision (A && B) || C, what is the minimum number of tests for MC/DC?",
      choices: ["2", "3", "4", "8"],
      answerIndex: 2,
      explanation: "MC/DC typically needs N+1 tests for N independent conditions: 3 conditions → 4 tests (vs 8 for exhaustive).",
    },
    {
      question: "Where do DO-178C test cases come from?",
      choices: [
        "From the source code structure",
        "From the requirements; coverage then measures how well those tests exercised the code",
        "From random inputs",
        "From the compiler's warnings",
      ],
      answerIndex: 1,
      explanation: "Requirements-based testing is primary; structural coverage is an analysis of its completeness.",
    },
    {
      question: "A coverage tool will be used to claim structural coverage credit. What does DO-178C require for it?",
      choices: [
        "Nothing",
        "Tool qualification under DO-330, because it replaces a verification activity",
        "That it be open source",
        "That it run on the target",
      ],
      answerIndex: 1,
      explanation: "Tools whose output is relied on without further verification must be qualified at a level set by their role.",
    },
  ],
  "arinc-429": [
    {
      question: "How many transmitters may drive one ARINC 429 bus?",
      choices: ["One, with up to 20 receivers", "Up to 31, with arbitration", "Two, one per direction", "Unlimited"],
      answerIndex: 0,
      explanation: "ARINC 429 is unidirectional: one source, many sinks; two-way traffic needs a second bus.",
    },
    {
      question: "Your decoder prints label 0o301 when the ICD says the transmitter sends 0o203. What is the likely bug?",
      choices: [
        "Wrong bus speed",
        "The 8 label bits weren't reversed: the label is transmitted MSB first while the rest of the word is LSB first",
        "Odd parity was treated as even",
        "The SSM was decoded as data",
      ],
      answerIndex: 1,
      explanation: "203₈ = 10 000 011₂; reversed it is 11 000 001₂ = 301₈. Reverse the label bits in software or let the controller do it.",
    },
    {
      question: "A BNR word arrives with SSM = 01. What should the receiver do with the value?",
      choices: [
        "Use it normally",
        "Treat it as No Computed Data: don't use it as valid data",
        "Negate it",
        "Use it only if parity is even",
      ],
      answerIndex: 1,
      explanation: "For BNR, 11 is normal operation; 01 is NCD, 10 functional test and 00 failure warning.",
    },
    {
      question: "Where is the sign of a BCD-encoded ARINC 429 value carried?",
      choices: ["Bit 29", "In the SSM bits (e.g. 00 plus/north, 11 minus/south)", "In the SDI bits", "In the parity bit"],
      answerIndex: 1,
      explanation: "BCD words use the SSM for sign/direction as well as NCD and functional test.",
    },
    {
      question: "Which parity does ARINC 429 use, and over which bits?",
      choices: ["Even parity over the data field", "Odd parity over all 32 bits (bit 32 is the parity bit)", "No parity", "CRC-8 over the label"],
      answerIndex: 1,
      explanation: "Bit 32 makes the total number of ones in the word odd.",
    },
  ],

  "redundancy-and-voting": [
    {
      question: "Why is mid-value select preferred to averaging for three redundant sensors?",
      choices: [
        "It is cheaper to compute",
        "A single failed sensor, however extreme its value, cannot pull the middle value outside the range of the two good sensors; an average can be dragged arbitrarily far",
        "Averaging is not allowed in avionics",
        "It removes the need for monitoring",
      ],
      answerIndex: 1,
      explanation: "In the lesson's test, a 1000-unit spike left the output at the good value. Monitoring is still needed to isolate the faulty channel.",
    },
    {
      question: "Why does the voter require a disagreement to persist for several samples before failing a channel?",
      choices: [
        "To save CPU time",
        "So transient spikes and noise don't cause nuisance failures; the persistence time is chosen shorter than the time a bad value takes to become hazardous",
        "Because sensors start slowly",
        "To allow automatic reintegration",
      ],
      answerIndex: 1,
      explanation: "Mid-value select masks a bad value from the first sample, so persistence only delays isolation, not protection.",
    },
    {
      question: "One channel of a triplex has failed. The remaining two now disagree persistently. What should the voter do?",
      choices: [
        "Pick the channel closest to the last output",
        "Declare the function lost (or use independent analytical redundancy), because two disagreeing channels can't show which one is wrong",
        "Average them and continue",
        "Reintegrate the failed channel",
      ],
      answerIndex: 1,
      explanation: "Duplex detects but cannot isolate. Guessing risks following the faulty channel.",
    },
    {
      question: "How should the voter's disagreement tolerance be chosen?",
      choices: [
        "As small as possible",
        "Larger than the worst-case disagreement between healthy channels (accuracy, inter-channel sampling skew × maximum rate of change, noise), yet small enough that an undetected error within it is harmless",
        "Equal to the sensor's full range",
        "By trial and error in flight test",
      ],
      answerIndex: 1,
      explanation: "Too tight causes nuisance trips during fast manoeuvres; too loose lets dangerous errors through. Both limits come from analysis.",
    },
    {
      question: "What is a Byzantine fault, and what does tolerating f of them require?",
      choices: [
        "A fault in old hardware; it requires replacement",
        "A faulty node that sends different values to different receivers; tolerating f such faults needs 3f + 1 participants and agreement rounds, or hardware that prevents inconsistent broadcast",
        "A power failure; it requires a battery",
        "A software crash; it requires a watchdog",
      ],
      answerIndex: 1,
      explanation: "Lamport, Shostak and Pease (1982). Self-checking pairs and guarded time-triggered buses are hardware answers.",
    },
    {
      question: "In Qantas Flight 72 (2008), what allowed erroneous angle-of-attack data through the flight-control computers?",
      choices: [
        "All three sensors failed",
        "A spike-rejection algorithm with a 1.2 s memorisation period could be defeated by a specific pattern of spikes 1.2 s apart from one faulty unit",
        "The pilots disabled the monitors",
        "A software update installed the wrong version",
      ],
      answerIndex: 1,
      explanation: "The lesson's model shows isolated spikes rejected but a spike timed at the hold's expiry accepted. Test fault patterns, and re-validate before accepting values.",
    },
  ],

  "arp4754a-arp4761": [
    {
      question: "Where does a software item's DAL come from?",
      choices: [
        "DO-178C assigns it based on code size",
        "The system safety process: the FHA classifies failure conditions, and ARP4754B assigns FDALs and IDALs through the architecture, considering independence",
        "The customer chooses it",
        "It is always DAL A for flight software",
      ],
      answerIndex: 1,
      explanation: "DO-178C says how to develop to a level. ARP4754B and ARP4761A determine which level and why.",
    },
    {
      question: "What is the difference between the PSSA and the SSA?",
      choices: [
        "They are the same analysis",
        "The PSSA evaluates the proposed architecture and derives safety requirements for items; the SSA verifies that the implemented system meets the targets",
        "The PSSA is for software and the SSA for hardware",
        "The SSA happens before the FHA",
      ],
      answerIndex: 1,
      explanation: "Preliminary assessment during design, final assessment after implementation and verification. The FHA precedes both.",
    },
    {
      question: "Under AMC 25.1309, what is the average probability objective for a catastrophic failure condition?",
      choices: ["< 10⁻⁵ per flight hour", "< 10⁻⁷ per flight hour", "< 10⁻⁹ per flight hour, and no single failure may cause it", "No quantitative objective"],
      answerIndex: 2,
      explanation: "Hazardous is < 10⁻⁷ and major is < 10⁻⁵. Catastrophic failure conditions lead to FDAL A.",
    },
    {
      question: "A top event needs an evident failure A and a latent failure B (both 10⁻⁵ per hour). B is checked every τ hours. Why does τ matter so much?",
      choices: [
        "It doesn't; only the failure rates matter",
        "B stays failed until checked, so the average probability is about λA·λB·τ/2: τ = 10 h gives 5 × 10⁻¹⁰, but τ = 1000 h gives 5 × 10⁻⁸",
        "Checks increase the failure rate",
        "τ only affects maintenance cost",
      ],
      answerIndex: 1,
      explanation: "Latent-failure exposure time is a safety parameter. It drives power-up BIT design and Certification Maintenance Requirements.",
    },
    {
      question: "ARP4754B allows a lower development assurance level for some members of an architecture. What makes this acceptable?",
      choices: [
        "A shorter schedule",
        "Demonstrated independence between members (for example, dissimilar designs or separate teams and tools), so one development error is unlikely to defeat both",
        "Using more processors",
        "Testing more hours",
      ],
      answerIndex: 1,
      explanation: "Without a solid independence argument, the full level applies. Weak independence claims are a common certification finding.",
    },
    {
      question: "Verification shows a monitor needs 80 ms to detect a runaway, but the PSSA assumed 50 ms. What is the correct action?",
      choices: [
        "Change the requirement to 80 ms and continue",
        "Feed it back to the safety assessment: re-run the PSSA with the real latency, and redesign if the targets are no longer met",
        "Ignore it if testing passes",
        "Increase the processor clock and don't report it",
      ],
      answerIndex: 1,
      explanation: "Safety assumptions are requirements. Changes flow back up to the PSSA, the system-level counterpart of DO-178C's feedback of derived requirements.",
    },
  ],
};
