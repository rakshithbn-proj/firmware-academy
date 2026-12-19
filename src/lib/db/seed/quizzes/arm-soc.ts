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
  "caches-and-coherency": [
    {
      question: "The CPU fills a buffer in write-back cacheable memory, then starts a non-coherent DMA that reads it. What must happen first?",
      choices: ["Invalidate the buffer's cache lines", "Clean the buffer's cache lines", "Disable the MMU", "Nothing: DMA reads through the cache"],
      answerIndex: 1,
      explanation: "Clean writes dirty lines back to memory so the DMA engine, which doesn't see the cache, reads the real data.",
    },
    {
      question: "A DMA engine writes received data into memory. Why invalidate the buffer again after the transfer, before the CPU reads it?",
      choices: [
        "To make the transfer faster",
        "Speculative prefetches may have loaded stale lines into the cache during the transfer",
        "Because invalidate also starts the next DMA transfer",
        "It isn't needed if you invalidated before",
      ],
      answerIndex: 1,
      explanation: "Cores can speculatively fill lines at any time; the final invalidate guarantees the CPU reads what the DMA wrote.",
    },
    {
      question: "Why must DMA buffers be aligned to, and sized in, whole cache lines on a non-coherent system?",
      choices: [
        "DMA engines can't address unaligned memory",
        "Invalidating a line shared with another variable can discard that variable's latest value",
        "Caches only store aligned data",
        "It halves power consumption",
      ],
      answerIndex: 1,
      explanation: "Maintenance works on whole lines; an unrelated variable in the same line gets cleaned or discarded too.",
    },
    {
      question: "What does an ACE-Lite (I/O-coherent) DMA master give you?",
      choices: [
        "Its own coherent cache",
        "Its reads snoop CPU caches and its writes invalidate them, so software maintenance isn't needed",
        "Higher clock speed",
        "Encryption of DMA traffic",
      ],
      answerIndex: 1,
      explanation: "I/O coherency lets a cache-less master participate in coherency; in Linux such devices are marked dma-coherent.",
    },
    {
      question: "In a Linux driver, what is the right way to handle cache maintenance for a streaming DMA buffer?",
      choices: [
        "Inline assembly cache instructions",
        "The DMA API: dma_map_single() and dma_sync_single_for_cpu()/for_device()",
        "Mark the whole of RAM uncached",
        "Call flush_cache_all() before every transfer",
      ],
      answerIndex: 1,
      explanation: "The DMA API performs the correct operations for the platform (or none on coherent hardware) based on the direction.",
    },
  ],
  "exception-levels-and-trustzone": [
    {
      question: "At which exception level does the Arm Trusted Firmware secure monitor (BL31) run?",
      choices: ["EL0", "EL1", "EL2", "EL3"],
      answerIndex: 3,
      explanation: "EL3 is the only level that can switch security states (via SCR_EL3.NS), so the secure monitor lives there.",
    },
    {
      question: "How does a Non-secure Linux kernel request a service from the secure world?",
      choices: ["SVC instruction", "HVC instruction", "SMC instruction, handled by the EL3 monitor", "Writing to /dev/mem"],
      answerIndex: 2,
      explanation: "SMC traps to EL3; the monitor saves Non-secure state, switches worlds and dispatches to the secure OS.",
    },
    {
      question: "Why can't Non-secure software read a DRAM region assigned to the secure world?",
      choices: [
        "Linux politely avoids it",
        "Bus transactions carry an NS attribute and the TZASC rejects Non-secure accesses to secure regions",
        "The region is encrypted with the user's password",
        "The MMU of the secure world is always on",
      ],
      answerIndex: 1,
      explanation: "TrustZone enforcement is in hardware: the NS bit travels with every transaction and is filtered by the address-space controller.",
    },
    {
      question: "Which feature commonly used by Linux on Arm is implemented by TF-A behind SMC calls?",
      choices: ["The scheduler", "PSCI: CPU on/off, suspend and system reset", "The page allocator", "USB enumeration"],
      answerIndex: 1,
      explanation: "PSCI calls go to EL3 firmware; device trees select it with enable-method = \"psci\".",
    },
    {
      question: "What is OP-TEE?",
      choices: [
        "A Linux distribution for TrustZone",
        "A trusted OS running in the secure world (S-EL1) that hosts trusted applications",
        "A bootloader that replaces U-Boot",
        "The EL2 hypervisor in KVM",
      ],
      answerIndex: 1,
      explanation: "OP-TEE is loaded as BL32 and serves Linux clients through the tee driver and GlobalPlatform APIs.",
    },
  ],
};
