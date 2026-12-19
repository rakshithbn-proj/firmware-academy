import type { QuizQuestion } from "../../schema";

export const interviewPrepQuizzes: Record<string, QuizQuestion[]> = {
  "interview-c-questions": [
    {
      question: "A counter shared between an ISR and main() is declared volatile. Is `counter++` in main() now safe?",
      choices: [
        "Yes, volatile makes it atomic",
        "No: it is still a read-modify-write that an interrupt can split; use a critical section or an atomic operation",
        "Yes, on any 32-bit MCU",
        "Only if the variable is also const",
      ],
      answerIndex: 1,
      explanation: "volatile forces real memory accesses but gives no atomicity; the ISR can run between the load and the store.",
    },
    {
      question: "What does `int *const p;` declare?",
      choices: ["A pointer to a const int", "A const pointer to an int: p can't change, *p can", "A const int", "A pointer to a function"],
      answerIndex: 1,
      explanation: "const applies to what is on its left (here the pointer); `const int *p` is a pointer to const int.",
    },
    {
      question: "With 32-bit int, what's wrong with `uint32_t p = x * y;` where x and y are uint16_t 0xFFFF?",
      choices: [
        "Nothing",
        "x and y promote to signed int, and 65535×65535 overflows int: undefined behaviour",
        "The result is truncated to 16 bits",
        "uint16_t can't be multiplied",
      ],
      answerIndex: 1,
      explanation: "Integer promotion converts both operands to int; cast one operand to uint32_t first.",
    },
    {
      question: "What is sizeof(struct { uint8_t a; uint32_t b; uint8_t c; }) on a typical 32-bit ABI?",
      choices: ["6", "8", "12", "16"],
      answerIndex: 2,
      explanation: "3 bytes of padding after a to align b, and 3 more after c so arrays stay aligned: 12. Reordering largest-first gives 8.",
    },
    {
      question: "Why is `1 << 31` a bug in portable C on a 32-bit int platform?",
      choices: [
        "It is slower than 1u << 31",
        "1 is a signed int and shifting into the sign bit overflows: undefined behaviour",
        "Shifts are not allowed on constants",
        "It produces 0",
      ],
      answerIndex: 1,
      explanation: "Use unsigned constants (1u << 31) for bit masks.",
    },
  ],
  "embedded-system-design-interviews": [
    {
      question: "What should you do in the first few minutes of an embedded system design interview?",
      choices: [
        "Pick the microcontroller part number",
        "Clarify requirements, scale and constraints, and state your assumptions",
        "Write the main loop",
        "Discuss your previous job",
      ],
      answerIndex: 1,
      explanation: "Clarifying first shows judgement and prevents designing the wrong system.",
    },
    {
      question: "A device must last 2 years on a 2000 mAh battery. What average current budget does that imply?",
      choices: ["About 11 µA", "About 114 µA", "About 1.1 mA", "About 11 mA"],
      answerIndex: 1,
      explanation: "2000 mAh / 17,520 h ≈ 0.114 mA; then derate for temperature and self-discharge.",
    },
    {
      question: "Which topic most clearly signals senior-level thinking in these interviews?",
      choices: [
        "Naming the newest MCU",
        "Failure modes and recovery, testing strategy and production concerns like updates and provisioning",
        "Writing code on the whiteboard",
        "Using as many acronyms as possible",
      ],
      answerIndex: 1,
      explanation: "Seniors design for things going wrong and for the product's whole life, not just the happy path.",
    },
    {
      question: "The interviewer says 'you decide' about a requirement. What's the best response?",
      choices: [
        "Insist they decide",
        "Choose a reasonable value, state it explicitly with the reason, and move on",
        "Skip that part of the design",
        "Design for every possible value",
      ],
      answerIndex: 1,
      explanation: "Stating assumptions keeps the design concrete and lets the interviewer redirect if needed.",
    },
    {
      question: "How should you present a major design choice?",
      choices: [
        "As the only option",
        "With the alternative you considered and the trade-off that made you choose",
        "Without explanation, to save time",
        "By citing what a famous company does",
      ],
      answerIndex: 1,
      explanation: "Naming the alternatives and trade-offs shows you understand the design space, not just one answer.",
    },
  ],
};
