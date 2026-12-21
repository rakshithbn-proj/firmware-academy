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
  "interview-concurrency-questions": [
    {
      question: "The main loop runs `pending &= ~EV_RX;` on a volatile byte that interrupts also set bits in. What can go wrong?",
      choices: [
        "Nothing: volatile makes the operation atomic",
        "An interrupt between the load and the store sets its bit, and the store writes back the old value, losing that event",
        "The compiler removes the statement",
        "It causes a hard fault",
      ],
      answerIndex: 1,
      explanation: "volatile forces each access to happen but doesn't make the read-modify-write atomic. Use a critical section, atomics or single-writer flags.",
    },
    {
      question: "Why does the 64-bit tick read loop re-read the overflow count after reading the hardware counter?",
      choices: [
        "To slow the loop down",
        "If the counter wrapped and the ISR ran between the reads, the high and low halves would come from different moments; a changed high half triggers a retry",
        "Because the hardware counter must be read twice",
        "To clear the overflow flag",
      ],
      answerIndex: 1,
      explanation: "Without the check, time can jump backwards by about 2³². If interrupts are disabled, the pending-overflow flag must also be checked.",
    },
    {
      question: "What is the standard remedy for priority inversion on an RTOS mutex?",
      choices: [
        "Give every task the same priority",
        "Priority inheritance (or a priority ceiling), so the mutex holder runs at the waiting high-priority task's priority until it releases the mutex",
        "Replace the mutex with a binary semaphore",
        "Increase the tick rate",
      ],
      answerIndex: 1,
      explanation: "This was the fix for the Mars Pathfinder resets. Binary semaphores typically don't implement inheritance.",
    },
    {
      question: "In the SPSC ring buffer, why must the producer store the new head with release ordering?",
      choices: [
        "To make the store faster",
        "So the data written into the slot is visible before the consumer can see the new head and read that slot",
        "Because head is 32 bits",
        "It isn't necessary on any platform",
      ],
      answerIndex: 1,
      explanation: "The consumer pairs it with an acquire load of head. Without ordering, the compiler or CPU could publish the index before the data.",
    },
    {
      question: "What changes if two ISRs push into the same SPSC queue?",
      choices: [
        "Nothing; it still works",
        "It becomes a multi-producer queue: the producers race on head, so you need a lock, interrupts disabled around the push, or a compare-and-swap design",
        "The queue must be made larger",
        "Only the consumer needs changing",
      ],
      answerIndex: 1,
      explanation: "The lock-free property relies on each index having exactly one writer.",
    },
  ],
  "interview-debugging-scenarios": [
    {
      question: "Asked why a device resets in the field, what should you establish first?",
      choices: [
        "Which compiler version was used",
        "Why it reset: the latched reset cause (brown-out, watchdog, fault, pin, power-on) and any crash record, because each points to different causes",
        "Whether adding a delay helps",
        "The colour of the status LED",
      ],
      answerIndex: 1,
      explanation: "Evidence before hypotheses: the reset cause splits the problem into power, hang, crash or external causes.",
    },
    {
      question: "Why does the crash record include a check word as well as a magic number?",
      choices: [
        "To encrypt the record",
        "After a power cycle RAM holds random data; the check stops a record that happens to contain the magic number from being reported as a real crash",
        "To make the record larger",
        "Because the hardware requires it",
      ],
      answerIndex: 1,
      explanation: "No-init RAM survives a reset but not a power cycle, so the firmware must be able to tell a real record from noise.",
    },
    {
      question: "On Cortex-M, how does a HardFault handler find the stacked registers of the faulting code?",
      choices: [
        "They are always on the main stack",
        "It tests bit 2 of the EXC_RETURN value in lr to see whether MSP or PSP was in use, then reads r0–r3, r12, lr, pc and xPSR from that stack",
        "It reads them from flash",
        "The debugger provides them",
      ],
      answerIndex: 1,
      explanation: "The stacked pc identifies the faulting instruction; CFSR, HFSR, MMFAR and BFAR say what kind of fault happened.",
    },
    {
      question: "Code works at -O0 but fails at -O2. Which is a likely cause?",
      choices: [
        "The optimiser has a bug in most cases",
        "Code that was never correct: a missing volatile on ISR-shared data, undefined behaviour, or timing that depended on slow code",
        "-O2 disables interrupts",
        "Release builds don't initialise the stack",
      ],
      answerIndex: 1,
      explanation: "Optimisation exposes latent bugs. Bisect by file, enable warnings, use sanitizers in host tests and read the assembly.",
    },
    {
      question: "An I²C sensor's SDA line stays low after an MCU reset. What is the standard recovery?",
      choices: [
        "Increase the pull-up resistance",
        "Clock SCL up to nine times until the slave releases SDA, then send a STOP condition; also add transaction timeouts",
        "Reset the MCU repeatedly",
        "Switch the sensor to SPI",
      ],
      answerIndex: 1,
      explanation: "A transaction interrupted mid-byte leaves the slave waiting for clocks while driving SDA low.",
    },
  ],
  "design-practice-data-logger": [
    {
      question: "A load draws 3 mA for 5 ms once a minute. What is its average current?",
      choices: [
        "3 mA",
        "0.25 µA",
        "15 µA",
        "50 µA",
      ],
      answerIndex: 1,
      explanation: "Charge per occurrence is 3000 µA × 0.005 s = 15 µC; divided by 60 s gives 0.25 µA.",
    },
    {
      question: "In the worked budget, BLE advertising every 2 s uses 7 µA of a 9.7 µA total. What is the senior response?",
      choices: [
        "Accept a 2.1-year life with no margin",
        "Point out that advertising dominates and propose trade-offs, such as a 10 s interval (about 5 years) or advertising only in a window, explaining the effect on app connection time",
        "Switch to a bigger microcontroller",
        "Remove the flash memory",
      ],
      answerIndex: 1,
      explanation: "The budget table shows where the energy goes, which tells you where design changes pay off.",
    },
    {
      question: "Why does the design put a bulk capacitor across the coin cell?",
      choices: [
        "To increase the battery's capacity",
        "Coin cells have high internal resistance, worse in the cold; current peaks from flash erase or the radio could drop the voltage below brown-out, so the capacitor supplies the peaks",
        "To filter sensor noise",
        "Because BLE requires it",
      ],
      answerIndex: 1,
      explanation: "Average current sets battery life, but peak current and internal resistance decide whether the device browns out.",
    },
    {
      question: "How does the logger find where to continue writing after a reset?",
      choices: [
        "It keeps the write pointer only in RAM",
        "It scans the flash for the first erased record (or uses sector sequence numbers), since records are written sequentially, and skips records whose CRC fails",
        "It erases the whole flash at boot",
        "It asks the phone",
      ],
      answerIndex: 1,
      explanation: "Persistent structure in the log itself survives resets; the CRC detects records half-written during a brown-out.",
    },
    {
      question: "A 32.768 kHz crystal has ±20 ppm tolerance. How should the logger keep timestamps accurate to within a minute?",
      choices: [
        "No action is needed; 20 ppm is negligible",
        "Resynchronise the clock from the phone at every connection, record the correction, and mark records as time-uncertain after a reset without sync",
        "Use a faster crystal",
        "Timestamp records on the phone only",
      ],
      answerIndex: 1,
      explanation: "20 ppm is up to 1.7 s per day, more at temperature extremes, so long gaps without sync accumulate error.",
    },
  ],
  "technical-leadership-design-reviews": [
    {
      question: "Why should a design document include alternatives considered?",
      choices: [
        "To make the document longer",
        "So reviewers can judge the proposal against other options and the evidence for rejecting them; a design with no alternatives looks like a decision made before thinking",
        "Because templates require it",
        "To give the reviewers something to approve instead",
      ],
      answerIndex: 1,
      explanation: "Honest alternatives, including doing nothing when realistic, show the trade-offs behind the decision.",
    },
    {
      question: "What makes a design review meeting effective?",
      choices: [
        "The author presents slides from the start",
        "Reviewers read the document in advance, discussion focuses on decisions and risks, and outcomes (decisions, blocking issues, actions with owners) are recorded",
        "Inviting as many people as possible",
        "Approving quickly to keep the schedule",
      ],
      answerIndex: 1,
      explanation: "Without pre-reading and recorded outcomes, reviews become presentations and the same discussions repeat.",
    },
    {
      question: "Which review comment is best?",
      choices: [
        "\"This won't scale.\"",
        "\"With 32 sensors at 1 kHz this queue fills in 4 ms if the consumer is preempted longer than that; how is that handled?\" (marked blocking)",
        "\"You always write designs like this.\"",
        "\"Looks fine.\" without reading",
      ],
      answerIndex: 1,
      explanation: "Specific, explained, about the design, labelled with severity, and phrased to invite the author's answer.",
    },
    {
      question: "When is a design document usually worth writing?",
      choices: [
        "For every one-line change",
        "For changes that are hard to reverse, cross team boundaries, affect safety, security or deployed devices, or have several reasonable options",
        "Never; code is the documentation",
        "Only when a manager asks",
      ],
      answerIndex: 1,
      explanation: "Small, reversible changes need a good commit message; consequential ones need a recorded decision.",
    },
    {
      question: "An interviewer asks how you raised the bar on your team. What makes a strong answer?",
      choices: [
        "\"I set high standards.\"",
        "A concrete before-and-after: what you introduced (CI, checklists, crash telemetry, postmortems, mentoring) and the measurable change it produced",
        "A list of tools you like",
        "Describing your manager's initiatives",
      ],
      answerIndex: 1,
      explanation: "Leadership claims need specific situations and outcomes.",
    },
  ],
};
