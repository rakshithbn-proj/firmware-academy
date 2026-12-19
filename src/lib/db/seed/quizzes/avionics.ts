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
};
