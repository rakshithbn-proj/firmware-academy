import type { QuizQuestion } from "../../schema";

export const automotiveQuizzes: Record<string, QuizQuestion[]> = {
  "can-fd-and-xl": [
    {
      question: "Which part of a CAN FD frame runs at the faster data bit rate?",
      choices: [
        "The whole frame",
        "From after the BRS bit through the CRC, when one transmitter owns the bus",
        "Only the arbitration field",
        "Only the ACK slot",
      ],
      answerIndex: 1,
      explanation: "Arbitration and ACK need every node in the same bit time, so they stay at the nominal rate; the data phase can go faster.",
    },
    {
      question: "A CAN FD frame has DLC = 13. How many data bytes does it carry?",
      choices: ["13", "24", "32", "48"],
      answerIndex: 2,
      explanation: "DLC 9–15 map to 12, 16, 20, 24, 32, 48, 64 bytes; DLC 13 is 32 bytes.",
    },
    {
      question: "Worst case, a classic CAN frame with 8 data bytes and an 11-bit ID is 135 bits. At 500 kbit/s with a 10 ms period, what load does it add?",
      choices: ["0.27%", "1.35%", "2.7%", "27%"],
      answerIndex: 2,
      explanation: "135 bits × 2 µs = 270 µs every 10 ms = 2.7% of the bus.",
    },
    {
      question: "What happens if a node with a classic-CAN-only controller is on a bus carrying CAN FD frames?",
      choices: [
        "It ignores them silently",
        "It sees them as malformed and raises error frames, disturbing the bus",
        "It converts them to classic frames",
        "It forwards them unchanged",
      ],
      answerIndex: 1,
      explanation: "Classic controllers don't understand the FDF bit and flag FD frames as errors; all nodes must be FD-tolerant.",
    },
    {
      question: "What does CAN XL add over CAN FD?",
      choices: [
        "Payloads up to 2048 bytes, faster data phases and separate priority and acceptance fields",
        "Remote frames",
        "A shared clock line",
        "Bidirectional point-to-point links only",
      ],
      answerIndex: 0,
      explanation: "CAN XL (ISO 11898-1:2024) targets near-Ethernet payloads with CAN arbitration, and can tunnel Ethernet frames.",
    },
  ],
  "iso-26262-fundamentals": [
    {
      question: "A hazardous event is rated S3, E4, C3. Which ASIL results?",
      choices: ["QM", "ASIL B", "ASIL C", "ASIL D"],
      answerIndex: 3,
      explanation: "Highest severity, exposure and controllability give ASIL D (S+E+C = 10).",
    },
    {
      question: "What does a safety goal specify, in addition to the hazard to avoid?",
      choices: [
        "The microcontroller part number",
        "An ASIL, a safe state and a fault-tolerant time interval",
        "The coding standard",
        "The test bench supplier",
      ],
      answerIndex: 1,
      explanation: "Safety goals are top-level safety requirements; detection plus reaction must complete within the FTTI.",
    },
    {
      question: "Which is a valid ASIL decomposition of an ASIL D requirement?",
      choices: ["A(D) + A(D)", "B(D) + B(D)", "QM(D) + QM(D)", "C(D) + QM(D)"],
      answerIndex: 1,
      explanation: "ASIL D may be decomposed into C(D)+A(D), B(D)+B(D) or D(D)+QM(D), and only with sufficiently independent elements.",
    },
    {
      question: "QM and ASIL C software share one ECU. What must you show to avoid developing everything to ASIL C?",
      choices: [
        "That the QM code is small",
        "Freedom from interference: spatial, temporal and communication",
        "That the QM code compiles without warnings",
        "That both run on the same RTOS",
      ],
      answerIndex: 1,
      explanation: "Lower-integrity software must be unable to corrupt memory, starve timing or corrupt data of higher-integrity software.",
    },
    {
      question: "Why does ASIL decomposition require a dependent-failure analysis?",
      choices: [
        "To compute the bill of materials",
        "To show the redundant elements can't fail together through a common cause (supply, clock, shared design bug)",
        "To decide the ECU's colour coding",
        "It doesn't: decomposition is always allowed",
      ],
      answerIndex: 1,
      explanation: "Redundancy only reduces risk if failures are independent; common causes would defeat it.",
    },
  ],
  "uds-diagnostics": [
    {
      question: "An ECU answers a 0x22 ReadDataByIdentifier request positively. Which byte does the response start with?",
      choices: ["0x22", "0x62", "0x7F", "0xA2"],
      answerIndex: 1,
      explanation: "Positive responses use SID + 0x40, so 0x22 becomes 0x62.",
    },
    {
      question: "An erase routine takes 4 seconds. What should the ECU send while it works?",
      choices: [
        "Nothing until it's done",
        "Negative response 0x7F 0x31 0x78 (response pending), repeated within P2* until the final answer",
        "An ECUReset",
        "A TesterPresent",
      ],
      answerIndex: 1,
      explanation: "NRC 0x78 tells the tester to keep waiting, extending the timeout to P2*.",
    },
    {
      question: "Why does a tester keep sending 3E 80 during a long extended-session job?",
      choices: [
        "To read DTCs",
        "TesterPresent keeps the session alive before the S3 timer returns the ECU to the default session",
        "To unlock security access",
        "To reset the ECU",
      ],
      answerIndex: 1,
      explanation: "Without traffic the S3 timer (about 5 s) drops the session; 0x80 suppresses the positive reply.",
    },
    {
      question: "Which practice makes 0x27 SecurityAccess robust?",
      choices: [
        "A fixed seed so testers can precompute keys",
        "Random seeds, an attempt counter with an enforced delay that survives resets, and per-ECU or certificate-based keys",
        "Unlimited key attempts to help workshops",
        "Sending the key in the seed response",
      ],
      answerIndex: 1,
      explanation: "Random seeds stop replay, delays stop brute force, and per-ECU keys or 0x29 authentication avoid one fleet-wide secret.",
    },
    {
      question: "In a DTC status byte, what does the confirmedDTC bit (bit 3) indicate?",
      choices: [
        "The test is failing at this instant",
        "The fault met the confirmation criteria (e.g. failed in enough cycles) and is stored in fault memory",
        "The warning lamp is requested",
        "The DTC was cleared",
      ],
      answerIndex: 1,
      explanation: "testFailed (bit 0) is the live state; confirmedDTC means it has matured and is stored, often with a freeze frame.",
    },
  ],
};
