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

  "senior-behavioural-interviews": [
    {
      question: "In a STAR answer, where should most of the time go?",
      choices: [
        "Situation, to give full background",
        "Action: your specific decisions, trade-offs and how you influenced others, about 60 % of the answer",
        "Result only",
        "Task, to describe the team's goals",
      ],
      answerIndex: 1,
      explanation: "Interviewers score what you did. Keep situation and task brief, and close with a quantified result and a learning.",
    },
    {
      question: "Why can a well-told story still lead to a lower level offer in a staff loop?",
      choices: [
        "Stories are not scored",
        "If its scope is a single component or team, it shows senior-level behaviour; staff loops look for cross-team direction-setting and multiplying others",
        "Staff loops have no behavioural rounds",
        "The story was too short",
      ],
      answerIndex: 1,
      explanation: "Scope caps level. For a staff loop, at least half the story bank should show cross-team impact.",
    },
    {
      question: "What makes a strong answer to \"tell me about a failure\"?",
      choices: [
        "A strength disguised as a weakness, such as working too hard",
        "A real failure with consequences, owning your part without blaming others, and spending most of the time on what you changed afterwards",
        "A failure caused entirely by someone else",
        "Saying you have never failed",
      ],
      answerIndex: 1,
      explanation: "Evasive answers are scored as a lack of self-awareness. Honest ownership plus a concrete change shows judgement.",
    },
    {
      question: "Which behaviour best demonstrates influence without authority?",
      choices: [
        "Escalating immediately to management",
        "Gathering data, discussing it privately with the decision owner first, offering a workable alternative, and documenting both options for the decision-maker",
        "Implementing your preferred design without telling anyone",
        "Refusing to proceed until others agree",
      ],
      answerIndex: 1,
      explanation: "Data plus a workable alternative, raised respectfully, changes decisions faster than escalation, and builds trust for the next one.",
    },
    {
      question: "An aerospace engineer interviewing for a GPU firmware role says: \"I did DO-178C DAL A with MC/DC.\" How should they improve it?",
      choices: [
        "Repeat it with more acronyms",
        "Translate it: explain it as the highest assurance level with full requirements traceability and condition-level test coverage, then connect it to what the team values, such as release confidence and reliability at scale",
        "Avoid mentioning aerospace experience",
        "Apologise that aerospace is slow",
      ],
      answerIndex: 1,
      explanation: "Domain jargon doesn't transfer by itself. Translate the rigour into terms the new team cares about, and show speed alongside it.",
    },
    {
      question: "A candidate answers: \"We had a tight schedule, we all worked hard, and the customer was happy.\" What is the main problem?",
      choices: [
        "It is too long",
        "No specific situation, no evidence of the candidate's own actions or decisions, and no quantified result, so it can't be scored above the lowest level",
        "It mentions the customer",
        "It should have used a different story structure",
      ],
      answerIndex: 1,
      explanation: "Rewrite from one concrete moment with stakes, give your own actions and trade-offs in the first person, and end with a measured outcome.",
    },
  ],
};
