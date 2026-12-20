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
  "cortex-m-overview": [
    {
      question: "Why does an RTOS on Cortex-M give each task its own PSP while interrupts use MSP?",
      choices: [
        "PSP is faster than MSP",
        "Interrupt stacking always uses one main stack, so task stacks never need room for nested interrupts and a context switch only swaps PSP",
        "MSP cannot be used in thread mode",
        "PSP is required for the FPU",
      ],
      answerIndex: 1,
      explanation:
        "Handlers always run on MSP. With tasks on PSP, the worst-case interrupt nesting is budgeted once on the main stack, and switching tasks means saving registers and changing PSP.",
    },
    {
      question: "Unprivileged thread-mode code needs a privileged operation done. How does it get there?",
      choices: [
        "It writes CONTROL to clear nPRIV",
        "It executes an SVC instruction, and the SVCall handler (privileged, handler mode) checks and performs the request",
        "It disables interrupts first",
        "It switches from PSP to MSP",
      ],
      answerIndex: 1,
      explanation:
        "Unprivileged code cannot raise its own privilege. An exception is the only way in, and SVC is the deliberate one: the handler validates the request and does the work.",
    },
    {
      question: "At the start of a fault handler, LR holds 0xFFFFFFFD. What does that tell you?",
      choices: [
        "The fault happened in another handler",
        "The interrupted code was in thread mode using PSP, so the stacked registers are on the process stack",
        "The FPU context was stacked",
        "LR is corrupted",
      ],
      answerIndex: 1,
      explanation:
        "EXC_RETURN 0xFFFFFFFD means return to thread mode on PSP. 0xFFFFFFF9 is thread mode on MSP and 0xFFFFFFF1 is handler mode; the E-variants indicate an FPU frame.",
    },
    {
      question: "A function pointer built by hand holds 0x08000194 (bit 0 clear) and is called on a Cortex-M4. What happens?",
      choices: [
        "The call works normally",
        "The core tries to switch to Arm state, which Cortex-M does not have, and raises a UsageFault (INVSTATE)",
        "The core runs the function in 16-bit mode",
        "The linker fixes it at run time",
      ],
      answerIndex: 1,
      explanation:
        "Cortex-M executes only Thumb code, and branch addresses must have bit 0 set. Clearing it requests Arm state and faults (HardFault on Armv6-M).",
    },
    {
      question: "You need TrustZone to isolate key storage on a mid-range MCU with a DSP-capable core. Which core fits?",
      choices: ["Cortex-M0+", "Cortex-M33", "Cortex-M3", "Cortex-M4"],
      answerIndex: 1,
      explanation:
        "TrustZone for Cortex-M arrived with Armv8-M. The M33 (Mainline) offers it together with optional DSP and FPU; M0+, M3 and M4 are Armv6/7-M and have no TrustZone.",
    },
  ],
  "memory-map-and-buses": [
    {
      question: "In the Armv7-M memory map, which region normally holds vendor peripherals such as GPIO and UART registers?",
      choices: ["0x0000_0000–0x1FFF_FFFF", "0x4000_0000–0x5FFF_FFFF", "0x2000_0000–0x3FFF_FFFF", "0xE000_0000–0xE00F_FFFF"],
      answerIndex: 1,
      explanation:
        "The Peripheral region starts at 0x4000_0000 with Device, execute-never attributes. 0xE000_0000 is the Private Peripheral Bus for the core's own NVIC, SysTick and SCB.",
    },
    {
      question: "Why do designs often put DMA buffers in a different SRAM bank from the CPU's stack and data?",
      choices: [
        "DMA cannot reach the first SRAM bank",
        "The bus matrix lets different masters access different slaves in parallel, so separate banks avoid arbitration stalls",
        "It makes the buffers cacheable",
        "Separate banks use less power",
      ],
      answerIndex: 1,
      explanation:
        "Contention only happens when two masters target the same slave. Splitting traffic across banks lets the CPU and DMA run at the same time.",
    },
    {
      question: "An ISR clears its peripheral flag on an APB bus as its very last instruction and immediately runs a second time. What is the likely cause?",
      choices: [
        "The NVIC priority is wrong",
        "The write was still buffered on its way through the bus bridge when the ISR returned, so the interrupt still looked pending",
        "APB registers are read-only",
        "The vector table is in flash",
      ],
      answerIndex: 1,
      explanation:
        "Writes to slow buses can be posted. Reading the register back or a DSB before returning makes sure the clear has taken effect.",
    },
    {
      question: "You are raising an STM32F4 from 16 MHz to 168 MHz. When must the flash wait states be increased?",
      choices: [
        "After switching to the faster clock",
        "Before switching to the faster clock",
        "Never; the accelerator handles it",
        "Only when running from RAM",
      ],
      answerIndex: 1,
      explanation:
        "If the clock rises first, the core fetches from flash faster than it can respond and executes corrupted instructions. Raise wait states first; lower them only after slowing the clock.",
    },
    {
      question: "On an STM32F4, what does the ART Accelerator do?",
      choices: [
        "Speeds up the APB bridge",
        "Hides flash wait states with a prefetch buffer and small instruction and data caches in front of flash",
        "Doubles the core clock",
        "Accelerates DMA transfers",
      ],
      answerIndex: 1,
      explanation:
        "Flash needs several wait states at full speed. Prefetch plus caching lets straight-line code and loops run close to zero wait states; branchy code and big tables still pay the cost.",
    },
  ],
  "clocks-and-plls": [
    {
      question: "An STM32F4 PLL has an 8 MHz HSE input. With M = 4, N = 168, P = 2 and Q = 7, what are SYSCLK and the USB clock?",
      choices: ["84 MHz and 24 MHz", "168 MHz and 48 MHz", "336 MHz and 48 MHz", "168 MHz and 96 MHz"],
      answerIndex: 1,
      explanation:
        "8/4 = 2 MHz into the VCO; ×168 = 336 MHz VCO; 336/2 = 168 MHz SYSCLK; 336/7 = 48 MHz for USB. Each intermediate value is inside its allowed range.",
    },
    {
      question: "Why is it not enough to check that a PLL configuration produces the right output frequency?",
      choices: [
        "Output frequency is irrelevant",
        "Intermediate values (VCO input and VCO frequency) have legal ranges; an out-of-range VCO may lock on one board and fail on another or at another temperature",
        "The PLL always produces exactly the input frequency",
        "Only the prescaler values matter",
      ],
      answerIndex: 1,
      explanation:
        "Datasheets specify ranges for the PLL input and VCO. Violating them gives configurations that seem to work but are not guaranteed.",
    },
    {
      question: "On an STM32F4 with HCLK 168 MHz and APB1 prescaler /4, what clock do the timers on APB1 count at?",
      choices: ["42 MHz", "84 MHz", "168 MHz", "21 MHz"],
      answerIndex: 1,
      explanation:
        "PCLK1 is 42 MHz, but when the APB prescaler is not 1, the timers on that bus get twice PCLK: 84 MHz. Using 42 MHz in the calculation doubles every timer frequency.",
    },
    {
      question: "You configure GPIOB registers, but the pins do nothing and reads return 0. No fault occurs. What is the most likely cause on an STM32?",
      choices: [
        "The NVIC is disabled",
        "The GPIOB clock enable bit in RCC was never set, so register writes are ignored",
        "The flash wait states are wrong",
        "The pins need the PLL",
      ],
      answerIndex: 1,
      explanation:
        "Peripheral clocks start disabled to save power. On STM32 an unclocked peripheral ignores writes and reads as zero without faulting.",
    },
    {
      question: "What does the clock security system (CSS) on an STM32 do when the external crystal fails?",
      choices: [
        "Nothing; the chip stops",
        "Switches the system clock to the internal HSI and raises an NMI so firmware can react",
        "Restarts the crystal automatically",
        "Switches to the PLL",
      ],
      answerIndex: 1,
      explanation:
        "CSS detects HSE failure, falls back to HSI and signals an NMI. All baud rates and timer periods are now based on a different clock, so the handler should record the event and reach a safe state.",
    },
  ],
  "interrupt-latency": [
    {
      question: "What is the hardware interrupt entry latency of a Cortex-M4 with zero-wait-state memory?",
      choices: ["1 cycle", "12 cycles", "100 cycles", "It depends on the IRQ number"],
      answerIndex: 1,
      explanation:
        "Cortex-M3/M4 stack eight registers in parallel with fetching the vector in 12 cycles. M0+ takes 15 and M0 16. Wait states, masking and software add to this.",
    },
    {
      question: "A driver disables interrupts for 20 µs while copying a buffer. What does that do to the system?",
      choices: [
        "Nothing, if its own ISR is short",
        "Adds up to 20 µs to the worst-case latency of every interrupt it masks",
        "Only affects lower-priority tasks",
        "Reduces latency because fewer interrupts run",
      ],
      answerIndex: 1,
      explanation:
        "Worst-case latency includes the longest period the interrupt is masked. Long critical sections hurt every interrupt, however short their handlers.",
    },
    {
      question: "How can a timer measure interrupt latency without external equipment?",
      choices: [
        "By counting how often the ISR runs",
        "Input capture latches the counter at the edge in hardware; the ISR reads the counter again and the difference is the latency in ticks",
        "By reading SysTick in the main loop",
        "By measuring the ISR's run time",
      ],
      answerIndex: 1,
      explanation:
        "The capture register holds the exact moment of the event, independent of software. Subtracting it from the counter on ISR entry gives the delay.",
    },
    {
      question: "You want urgent interrupts to stay live while protecting data shared with less urgent ones on a Cortex-M4. What should you use?",
      choices: [
        "PRIMASK via __disable_irq()",
        "BASEPRI, which masks only interrupts at or below a priority level",
        "FAULTMASK",
        "A volatile flag",
      ],
      answerIndex: 1,
      explanation:
        "BASEPRI raises the masking threshold without blocking more urgent interrupts. Those must then not call RTOS APIs, which is the rule behind configMAX_SYSCALL_INTERRUPT_PRIORITY.",
    },
    {
      question: "Which change most directly removes flash wait states from a critical interrupt path?",
      choices: [
        "Raising the interrupt's priority number",
        "Placing the vector table and the handler in SRAM (or ITCM on a Cortex-M7)",
        "Adding more `volatile`",
        "Enabling more peripherals",
      ],
      answerIndex: 1,
      explanation:
        "Vector fetch and handler fetch both pay flash wait states and cache misses. Moving them to zero-wait-state memory makes the timing shorter and more predictable.",
    },
  ],
  gpio: [
    {
      question: "Several devices share an interrupt line, and any of them may pull it low. Which output type should each device use?",
      choices: ["Push-pull", "Open-drain with a pull-up resistor", "Analog mode", "Push-pull with a pull-down"],
      answerIndex: 1,
      explanation:
        "Open-drain devices can only pull low or release, so they never fight each other. The pull-up makes the line high when nobody pulls it down (wired-AND).",
    },
    {
      question: "What does the GPIO output speed setting (OSPEEDR) control?",
      choices: [
        "How fast software can toggle the pin",
        "The slew rate of the edges: faster settings mean sharper edges and more ringing and emissions",
        "The maximum output current",
        "The input sampling rate",
      ],
      answerIndex: 1,
      explanation:
        "It sets edge sharpness. Use the lowest setting that meets the signal's timing; LEDs and buttons belong on the slowest.",
    },
    {
      question: "Why is `GPIOA->ODR |= 1u << 5;` risky when an ISR also changes other pins on port A?",
      choices: [
        "ODR is read-only",
        "It is a read-modify-write: an ISR changing another pin between the read and the write gets its change overwritten. BSRR sets or clears one pin in a single store",
        "It is slower than BSRR but otherwise identical",
        "It changes the pin mode",
      ],
      answerIndex: 1,
      explanation:
        "BSRR writes are atomic per pin: 1 bits set or reset their pin and 0 bits do nothing, so concurrent contexts cannot clobber each other.",
    },
    {
      question: "A UART is configured correctly, but nothing appears on its TX pin. What GPIO setting is commonly missing?",
      choices: [
        "A pull-down on TX",
        "The pin's mode set to alternate function with the correct AF number from the datasheet",
        "Open-drain output type",
        "Analog mode",
      ],
      answerIndex: 1,
      explanation:
        "Peripherals reach pins only through the alternate-function multiplexer. The AF number for each pin and peripheral is in the datasheet's pin table.",
    },
    {
      question: "What is a robust way to debounce a mechanical button?",
      choices: [
        "Count every edge interrupt",
        "Sample the pin at a fixed rate and accept a new state only after it has been stable for several consecutive samples",
        "Add `volatile` to the button variable",
        "Use the fastest GPIO speed",
      ],
      answerIndex: 1,
      explanation:
        "Contacts bounce for up to tens of milliseconds. Periodic sampling with a consecutive-sample requirement ignores the bounce and reports one clean transition.",
    },
  ],
  "timers-and-pwm": [
    {
      question: "A timer clocked at 84 MHz should produce a 20 kHz PWM with maximum duty resolution. Which PSC and ARR?",
      choices: ["PSC = 83, ARR = 49", "PSC = 0, ARR = 4199", "PSC = 4199, ARR = 0", "PSC = 1, ARR = 4200"],
      answerIndex: 1,
      explanation:
        "f = 84 MHz / ((PSC+1)(ARR+1)) = 84 MHz / 4200 = 20 kHz. The smallest prescaler keeps the largest ARR, giving 4200 duty steps.",
    },
    {
      question: "In PWM mode 1 on an up-counting timer with ARR = 999, what CCR value gives 30 % duty?",
      choices: ["30", "300", "700", "999"],
      answerIndex: 1,
      explanation: "The output is active while CNT < CCR, so duty = CCR / (ARR + 1) = 300 / 1000 = 30 %.",
    },
    {
      question: "Why enable the CCR preload when changing the duty cycle while the timer runs?",
      choices: [
        "To make the timer count faster",
        "So the new value takes effect at the next update event; otherwise a mid-period write below the current count causes a glitched period",
        "Preload is needed for input capture only",
        "To save power",
      ],
      answerIndex: 1,
      explanation:
        "Without preload, the compare can be missed for one period, giving a full-on or full-off pulse. Preload applies changes on period boundaries.",
    },
    {
      question: "TIM1 on an STM32 is configured for PWM, but no output appears, while the same code works on TIM3. What is a classic cause?",
      choices: [
        "TIM1 cannot generate PWM",
        "The main output enable (MOE) bit in the advanced timer's BDTR register is not set",
        "TIM1 needs a larger ARR",
        "TIM1 only counts down",
      ],
      answerIndex: 1,
      explanation:
        "Advanced timers have a main output enable (and a break input) for motor and power safety. Outputs stay off until MOE is set.",
    },
    {
      question: "You capture a 16-bit free-running counter on a rising edge (then = 65000) and on the falling edge (now = 1500). What is the pulse width in ticks?",
      choices: ["63500", "2036", "-63500", "1500"],
      answerIndex: 1,
      explanation:
        "(uint16_t)(1500 − 65000) = 2036: unsigned arithmetic handles one counter wrap correctly, as long as the pulse is shorter than a full counter period.",
    },
  ],
  watchdogs: [
    {
      question: "What can a window watchdog detect that an independent watchdog cannot?",
      choices: [
        "A failed main oscillator",
        "Code that kicks too early, such as a runaway loop executing the refresh repeatedly",
        "Power-on resets",
        "Stack overflows directly",
      ],
      answerIndex: 1,
      explanation:
        "A window watchdog resets on refreshes outside its time window. The independent watchdog accepts early kicks but keeps running from its own oscillator if the main clock fails.",
    },
    {
      question: "Why is kicking the watchdog from a periodic timer interrupt a poor strategy?",
      choices: [
        "Timer interrupts are too slow",
        "It only proves the timer interrupt runs; the main loop or tasks can be dead while the watchdog stays happy",
        "The watchdog cannot be written from an ISR",
        "It uses too much power",
      ],
      answerIndex: 1,
      explanation:
        "The kick must depend on evidence that the important work is progressing, for example check-ins from every monitored task collected by a low-priority supervisor.",
    },
    {
      question: "An IWDG is set for a nominal 1 s timeout from a 32 kHz LSI that may range from 17 to 47 kHz. How often should you plan to kick it?",
      choices: [
        "Every 1.5 s",
        "Comfortably more often than about 0.7 s, the shortest possible timeout",
        "Exactly every 1 s",
        "Every 1.9 s",
      ],
      answerIndex: 1,
      explanation:
        "The LSI tolerance makes the real timeout anywhere from about 0.7 s to 1.9 s. Kicking intervals must be planned for the shortest case.",
    },
    {
      question: "Why does a supervisor that kicks the watchdog run at low priority?",
      choices: [
        "Low-priority code runs faster",
        "If a higher-priority task hogs the CPU, the supervisor starves and the watchdog fires, exposing the problem",
        "High-priority tasks cannot access the watchdog",
        "To reduce interrupt latency",
      ],
      answerIndex: 1,
      explanation:
        "Running the kick at low priority makes CPU starvation visible as a watchdog reset, instead of being hidden by an urgent task that keeps kicking.",
    },
    {
      question: "On STM32, why must the NRST pin reset flag be checked last when decoding RCC->CSR?",
      choices: [
        "It is never set",
        "Internal resets also drive the reset pin, so the pin flag is set alongside most other causes",
        "It clears the other flags",
        "It is only valid after a power-on",
      ],
      answerIndex: 1,
      explanation:
        "A watchdog or software reset also asserts NRST, so the pin flag accompanies them. Only when no more specific flag is set does it mean an external reset.",
    },
  ],
  spi: [
    {
      question: "In SPI mode 0 (CPOL = 0, CPHA = 0), what is the idle clock level and when is data sampled?",
      choices: [
        "Idle high, sampled on the falling edge",
        "Idle low, sampled on the rising (leading) edge",
        "Idle low, sampled on the falling edge",
        "Idle high, sampled on the rising edge",
      ],
      answerIndex: 1,
      explanation: "CPOL = 0 means the clock idles low; CPHA = 0 samples on the first (leading) edge, which is rising.",
    },
    {
      question: "To read one register from an SPI sensor, why must the controller send a second byte after the address?",
      choices: [
        "To acknowledge the address",
        "SPI is a shift-register exchange: the controller must clock bits out to receive the reply, so it sends a dummy byte",
        "To set the clock polarity",
        "The sensor requires a checksum",
      ],
      answerIndex: 1,
      explanation: "Every received bit comes in while a bit goes out. Dummy bytes provide the clocks that carry the answer back.",
    },
    {
      question: "On STM32, why wait for BSY to clear rather than TXE before raising chip select?",
      choices: [
        "TXE is never set",
        "TXE only means the transmit buffer can take another byte; the last byte may still be shifting out",
        "BSY indicates a mode fault",
        "Chip select must be raised before the last byte",
      ],
      answerIndex: 1,
      explanation:
        "Raising CS while bits are still shifting cuts the last byte short, and many devices then discard the command.",
    },
    {
      question: "Every byte read from a new SPI device comes back as 0xFF. What is the most likely cause?",
      choices: [
        "CPOL/CPHA mismatch",
        "MISO is not being driven: chip select not reaching the device, the device unpowered, or the wrong pin",
        "The clock is too slow",
        "The data is correct",
      ],
      answerIndex: 1,
      explanation:
        "An undriven MISO line usually floats or is pulled high, reading all ones. A mode mismatch more typically gives values shifted by one bit.",
    },
    {
      question: "An STM32 SPI controller uses a GPIO for chip select with SSM set but SSI clear, and it keeps dropping out of controller mode. Why?",
      choices: [
        "The baud rate is too high",
        "With SSI clear the internal NSS reads low, so the block assumes another controller took the bus and raises a mode fault",
        "The GPIO is push-pull",
        "DMA is disabled",
      ],
      answerIndex: 1,
      explanation:
        "In software slave management, SSI supplies the internal NSS level. For a controller it must be high, or the block reports a mode fault and clears MSTR.",
    },
  ],
};
