import type { QuizQuestion } from "../../schema";

export const armSocQuizzes: Record<string, QuizQuestion[]> = {
  "nvic-and-isrs": [
    {
      question: "Your UART RX interrupt never fires. Which set of things must all be enabled?",
      choices: [
        "Only `NVIC_EnableIRQ(USART2_IRQn)`",
        "The peripheral's interrupt-enable bit, the NVIC line, and global interrupts (PRIMASK clear)",
        "Only `__enable_irq()`",
        "The SysTick timer and the NVIC line",
      ],
      answerIndex: 1,
      explanation:
        "An interrupt passes three gates: the peripheral must request it, the NVIC must enable that line, and the core must not be masking interrupts. Missing any one silences the handler.",
    },
    {
      question: "On Cortex-M, which priority value is the most urgent?",
      choices: ["The highest number allowed", "0", "It depends on the IRQ number", "15, always"],
      answerIndex: 1,
      explanation: "Lower numeric priority means higher urgency on Cortex-M, so 0 is the most urgent configurable level.",
    },
    {
      question: "Two pending interrupts have the same preempt (group) priority but different sub-priorities. What does sub-priority do?",
      choices: [
        "Lets the lower sub-priority value preempt the running ISR",
        "Decides which pending interrupt runs first; it never causes preemption",
        "Nothing on Cortex-M",
        "Sets the interrupt's stack size",
      ],
      answerIndex: 1,
      explanation:
        "Only group priority allows nesting. Sub-priority breaks ties between interrupts waiting to run at the same group priority.",
    },
    {
      question: "An ISR keeps re-entering immediately after it returns, starving the main loop. What is the most likely bug?",
      choices: [
        "The ISR is too short",
        "The peripheral's interrupt flag is not cleared before returning",
        "The vector table is in flash",
        "Tail-chaining is disabled",
      ],
      answerIndex: 1,
      explanation:
        "If the pending source is not acknowledged, the interrupt is asserted again as soon as the handler exits. Clear the flag, and on some parts make sure the write completes (read back or `__DSB()`).",
    },
    {
      question: "Why can a Cortex-M ISR be written as an ordinary C function?",
      choices: [
        "The compiler adds special prologue code for every function",
        "The hardware automatically stacks R0–R3, R12, LR, PC and xPSR on exception entry",
        "ISRs run in a separate address space",
        "The NVIC copies all registers to a shadow bank",
      ],
      answerIndex: 1,
      explanation:
        "Hardware stacking saves exactly the caller-saved registers of the AAPCS, so a normal C function obeys the calling convention without an assembly wrapper.",
    },
    {
      question: "Which critical-section pattern is safe to nest?",
      choices: [
        "`__disable_irq(); … __enable_irq();`",
        "Save PRIMASK, `__disable_irq()`, …, then restore the saved PRIMASK",
        "Set `BASEPRI` to 0 and leave it",
        "Call `NVIC_DisableIRQ` for every IRQ",
      ],
      answerIndex: 1,
      explanation:
        "Restoring the previous PRIMASK means an inner section does not re-enable interrupts that an outer section had disabled. A bare `__enable_irq()` would.",
    },
  ],

  "uart-basics": [
    {
      question: "How many bit-times does one byte take at 8N1?",
      choices: ["8", "9", "10", "11"],
      answerIndex: 2,
      explanation: "1 start bit + 8 data bits + no parity + 1 stop bit = 10 bit-times, so 115200 baud carries about 11.5 kB/s of payload.",
    },
    {
      question: "In which order are a UART frame's data bits sent?",
      choices: ["MSB first", "LSB first", "It depends on the parity setting", "Alternating from both ends"],
      answerIndex: 1,
      explanation: "Standard UART framing transmits the least significant bit first, right after the start bit.",
    },
    {
      question: "The receiver reports framing errors on most bytes. What is the most likely cause?",
      choices: [
        "The RX ring buffer is too small",
        "A baud-rate mismatch between the two ends",
        "Parity is disabled",
        "The TX pin has a pull-up",
      ],
      answerIndex: 1,
      explanation:
        "A framing error means the stop bit was sampled as 0. Systematic framing errors usually mean the two ends disagree on baud rate (or one clock is far off).",
    },
    {
      question: "Roughly what combined clock mismatch can an 8N1 UART link tolerate?",
      choices: ["About ±0.01 %", "About ±2–3 %", "About ±10 %", "Any mismatch: the start bit fixes it"],
      answerIndex: 1,
      explanation:
        "Timing resynchronizes at each start bit, but must stay accurate across the ~10 bits of one frame. Beyond a few percent the last bits are sampled in the wrong place.",
    },
    {
      question: "You connect an MCU's UART directly to a PC's RS-232 DB9 port. What is wrong?",
      choices: [
        "Nothing, as long as both use 115200 baud",
        "RS-232 uses ±3–15 V inverted levels; you need a transceiver such as a MAX3232",
        "RS-232 is synchronous and needs a clock line",
        "The PC requires parity to be enabled",
      ],
      answerIndex: 1,
      explanation:
        "The MCU uses 0/3.3 V logic levels; RS-232 uses higher, inverted voltages that can damage the pin. Use a level transceiver or a USB-serial adapter.",
    },
    {
      question: "The overrun flag is set during bursts at 921600 baud. Which change fixes the root cause best?",
      choices: [
        "Poll the RX flag more often in the main loop",
        "Receive with DMA into a circular buffer plus idle-line detection",
        "Enable parity",
        "Add a second stop bit on the receiver only",
      ],
      answerIndex: 1,
      explanation:
        "Overrun means a byte arrived before the previous one was read. DMA moves each byte in hardware regardless of CPU load; the idle interrupt marks the end of a burst.",
    },
  ],
};
