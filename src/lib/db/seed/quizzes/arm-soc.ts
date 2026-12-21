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
  i2c: [
    {
      question: "How is an I²C START condition signalled?",
      choices: [
        "SCL falls while SDA is high",
        "SDA falls while SCL is high",
        "SDA rises while SCL is high",
        "Both lines go low together",
      ],
      answerIndex: 1,
      explanation:
        "Data may change only while SCL is low. A falling SDA while SCL is high is START; a rising SDA while SCL is high is STOP.",
    },
    {
      question: "When the controller reads several bytes from a target, how does it signal the last byte?",
      choices: [
        "It sends a START",
        "It NACKs the last byte (leaves SDA high in the ninth clock), then sends STOP",
        "It stops clocking SCL",
        "It sends the address again",
      ],
      answerIndex: 1,
      explanation: "ACK after a byte means 'send more'. A NACK tells the target to stop driving SDA so the controller can send STOP.",
    },
    {
      question: "A Fast-mode (400 kHz, 300 ns max rise time) bus has 200 pF of capacitance. Roughly what is the largest pull-up that meets the rise time?",
      choices: ["10 kΩ", "About 1.8 kΩ", "47 kΩ", "100 Ω"],
      answerIndex: 1,
      explanation: "R_max = t_r / (0.8473 × C) = 300 ns / (0.8473 × 200 pF) ≈ 1.77 kΩ. A common 4.7 kΩ default would be too weak here.",
    },
    {
      question: "After an MCU reset mid-transaction, SDA is stuck low and no START can be generated. What is the standard recovery?",
      choices: [
        "Wait for the target to time out",
        "Drive SCL by hand for nine clocks so the target finishes its byte and sees a NACK, then generate a STOP",
        "Pull SDA high with the MCU's push-pull output",
        "Send the address 0x00",
      ],
      answerIndex: 1,
      explanation:
        "The target is still shifting out a byte. Nine clocks cover the rest of it plus the ACK slot; a STOP then resets every target's state machine.",
    },
    {
      question: "A datasheet lists a sensor's I²C address as 0xEC, but your driver gets no ACK at 0xEC. What should you try?",
      choices: [
        "A higher clock speed",
        "0x76: 0xEC is the 7-bit address 0x76 shifted left with the R/W bit included",
        "Address 0x00",
        "Swapping SDA and SCL",
      ],
      answerIndex: 1,
      explanation: "Datasheets mix 7-bit and 8-bit address notation. 0x76 << 1 = 0xEC (write) and 0xED (read).",
    },
  ],
  "can-basics": [
    {
      question: "Two CAN nodes start transmitting at the same time, with IDs 0x123 and 0x12F. What happens?",
      choices: [
        "Both frames are destroyed and both retry",
        "0x123 wins arbitration and its frame goes through intact; the 0x12F node backs off and retries later",
        "0x12F wins because it is larger",
        "The bus goes bus-off",
      ],
      answerIndex: 1,
      explanation:
        "Dominant (0) bits overwrite recessive (1). The node that sends 1 but reads 0 stops. The lower identifier wins without any lost bits.",
    },
    {
      question: "With power off, you measure 120 Ω between CAN_H and CAN_L. What does it indicate?",
      choices: [
        "Correct termination",
        "One of the two 120 Ω terminators is missing; a correctly terminated bus reads about 60 Ω",
        "A short circuit",
        "Too many terminators",
      ],
      answerIndex: 1,
      explanation: "Two 120 Ω resistors in parallel give 60 Ω. 120 Ω means one end is unterminated; around 40 Ω means an extra terminator.",
    },
    {
      question: "A single CAN node on a bench, with no other nodes, keeps retransmitting the same frame. Why?",
      choices: [
        "Its filters are wrong",
        "No receiver drives the ACK slot dominant, so it sees an ACK error and retries",
        "The bit rate is too low",
        "Extended IDs are not allowed alone",
      ],
      answerIndex: 1,
      explanation: "A frame needs at least one other node to acknowledge it. Alone, a node never gets an ACK; use a second node or loopback mode.",
    },
    {
      question: "A CAN controller's transmit error counter exceeds 255. What state is it in?",
      choices: ["Error active", "Bus off: it has stopped participating on the bus", "Error passive", "Sleep"],
      answerIndex: 1,
      explanation:
        "Above 127 (TEC or REC) a node is error passive; TEC above 255 makes it bus-off. Rejoining requires 128 × 11 recessive bits, and often a software request.",
    },
    {
      question: "Which acceptance filter (ID with mask, match when (id ^ filter) & mask == 0) accepts exactly IDs 0x100–0x10F?",
      choices: [
        "filter 0x100, mask 0x00F",
        "filter 0x100, mask 0x7F0",
        "filter 0x10F, mask 0x7FF",
        "filter 0x000, mask 0x000",
      ],
      answerIndex: 1,
      explanation: "Mask 0x7F0 compares the upper seven bits and ignores the lowest four, so any ID from 0x100 to 0x10F matches.",
    },
  ],
  adc: [
    {
      question: "A 12-bit ADC with a 3.3 V reference returns 2048. Approximately what is the input voltage?",
      choices: ["2.048 V", "1.65 V", "3.3 V", "0.8 V"],
      answerIndex: 1,
      explanation: "V ≈ raw × V_REF / 4095 = 2048 × 3.3 / 4095 ≈ 1.65 V, half of full scale.",
    },
    {
      question: "Why do readings from a high-impedance source come out low when the ADC sampling time is set to its minimum?",
      choices: [
        "The ADC has too many bits",
        "The sampling capacitor charges through the source resistance and does not reach the input voltage before sampling ends",
        "The reference voltage is too high",
        "DMA is too slow",
      ],
      answerIndex: 1,
      explanation:
        "Sampling is an RC charge: it needs roughly (R_source + R_ADC) × C_ADC × ln(2^(N+2)) to settle within a quarter LSB. Use a longer sampling time, a buffer or a reservoir capacitor.",
    },
    {
      question: "How many 12-bit samples must be summed (and shifted) to get a 14-bit result by oversampling?",
      choices: ["4", "16", "2", "64"],
      answerIndex: 1,
      explanation: "Each extra bit needs 4× the samples: 4^2 = 16 samples, summed and shifted right by 2.",
    },
    {
      question: "Why does oversampling for extra resolution need some noise on the input?",
      choices: [
        "Noise makes the ADC faster",
        "Without noise every sample reads the same code, so averaging gains no information between codes",
        "Noise increases the reference voltage",
        "It does not; noise always hurts",
      ],
      answerIndex: 1,
      explanation: "Noise of about one LSB (or added dither) spreads samples across neighbouring codes, so their average resolves values between codes.",
    },
    {
      question: "Your ADC reference is VDDA, which may vary from board to board. How can STM32 firmware correct the readings?",
      choices: [
        "Assume exactly 3.3 V",
        "Measure the internal VREFINT channel and use its factory calibration value to compute the actual VDDA",
        "Increase the sampling time",
        "Use 8-bit mode",
      ],
      answerIndex: 1,
      explanation:
        "VREFINT_CAL was measured at a known VDDA. VDDA = V_cal × VREFINT_CAL / VREFINT_raw gives the real reference for scaling other channels.",
    },
  ],
  dma: [
    {
      question: "The DMA stream is configured and enabled, but no data ever moves from the ADC. What is commonly missing?",
      choices: [
        "A larger buffer",
        "The peripheral's own DMA request enable (for example ADC_CR2_DMA), so it never asks the DMA for transfers",
        "The FPU",
        "A higher NVIC priority",
      ],
      answerIndex: 1,
      explanation: "DMA moves data only when the peripheral raises requests. Both the stream and the peripheral's DMA enable must be set.",
    },
    {
      question: "In a circular ADC buffer of two halves, what must happen when the half-transfer interrupt fires?",
      choices: [
        "Restart the DMA",
        "Process the first half before DMA wraps around and starts overwriting it",
        "Disable the ADC",
        "Process the second half",
      ],
      answerIndex: 1,
      explanation: "Half-transfer means the first half is full while DMA fills the second. The CPU has N / f_sample to finish with it.",
    },
    {
      question: "On a Cortex-M7 with D-cache enabled, what must the CPU do before reading a buffer DMA has just filled?",
      choices: [
        "Clean the cache lines",
        "Invalidate the buffer's cache lines so the CPU reads RAM instead of stale cached data",
        "Disable interrupts",
        "Nothing; DMA updates the cache",
      ],
      answerIndex: 1,
      explanation: "DMA writes RAM directly. Invalidating discards stale lines. Before DMA transmits a buffer, clean it so RAM has the CPU's latest writes.",
    },
    {
      question: "A UART receives variable-length messages through circular DMA. Which interrupt tells you a message has probably ended?",
      choices: [
        "Transfer complete, because the message filled the buffer",
        "The UART idle-line interrupt, which fires when the line has been quiet for one character time",
        "The DMA error interrupt",
        "The receive-not-empty interrupt for each byte",
      ],
      answerIndex: 1,
      explanation: "Half-transfer and transfer-complete track buffer position, not message boundaries. Idle line marks the gap after a message; read NDTR then to find how far DMA has written.",
    },
    {
      question: "A UART receive DMA runs in circular mode into a 512-byte buffer, and NDTR reads 412. Where will DMA write next?",
      choices: ["Index 412", "Index 100", "Index 511", "Index 0"],
      answerIndex: 1,
      explanation: "NDTR counts transfers remaining. 512 − 412 = 100 bytes have been written, so index 100 is next.",
    },
  ],
  "arm-profiles-a-r-m": [
    {
      question: "Which memory-management feature mainly distinguishes Cortex-A from Cortex-R and Cortex-M?",
      choices: [
        "Cortex-A has an MPU only",
        "Cortex-A has an MMU with virtual memory; R and M use MPUs that protect without translating",
        "Cortex-M has an MMU",
        "None of them have memory protection",
      ],
      answerIndex: 1,
      explanation: "The MMU enables rich OSes like Linux with per-process address spaces. MPUs give protection with predictable timing.",
    },
    {
      question: "What does dual-core lockstep, common on Cortex-R, provide?",
      choices: [
        "Twice the performance",
        "Two cores run the same instructions and hardware compares their outputs every cycle, detecting faults such as bit flips immediately",
        "Two independent operating systems",
        "Lower power",
      ],
      answerIndex: 1,
      explanation: "Lockstep trades throughput for fault detection, a standard route to the highest automotive safety integrity level.",
    },
    {
      question: "Why do many application SoCs include a Cortex-M companion core?",
      choices: [
        "To run Linux faster",
        "To handle hard real-time, always-on low-power and safety-supervision work that Linux is poorly suited for",
        "Because Cortex-A cannot access peripherals",
        "To replace the GPU",
      ],
      answerIndex: 1,
      explanation: "The companion runs an RTOS with deterministic timing, can stay on while big cores sleep, and can keep the system safe if Linux crashes.",
    },
    {
      question: "How does Linux typically load and communicate with firmware on a companion Cortex-M core?",
      choices: [
        "Through /dev/mem only",
        "remoteproc loads and starts the firmware; RPMsg carries messages over shared memory and mailbox interrupts",
        "Over a UART cable",
        "Through the device tree only",
      ],
      answerIndex: 1,
      explanation: "remoteproc manages the remote core's lifecycle and RPMsg provides message channels; OpenAMP implements the remote side.",
    },
    {
      question: "In a big.LITTLE system, why can the OS move a thread between big and LITTLE cores at any time?",
      choices: [
        "Each core has its own OS",
        "Both core types implement the same architecture, so the same code runs on either",
        "The LITTLE cores emulate the big ones",
        "Threads are recompiled when moved",
      ],
      answerIndex: 1,
      explanation: "Same ISA, different microarchitecture. The scheduler (Energy Aware Scheduling in Linux) places work by performance and energy.",
    },
  ],
  "mmu-and-virtual-memory": [
    {
      question: "On AArch64 with a 4 KB granule and 48-bit virtual addresses, how is a virtual address divided?",
      choices: [
        "Two 24-bit indices",
        "Four 9-bit table indices (L0–L3) and a 12-bit page offset",
        "One 36-bit index and a 12-bit offset",
        "Three 16-bit indices",
      ],
      answerIndex: 1,
      explanation: "4 × 9 + 12 = 48 bits. Each level's table has 512 entries; the offset addresses bytes within a 4 KB page.",
    },
    {
      question: "Why are peripheral registers mapped as Device memory rather than Normal memory?",
      choices: [
        "Device memory is faster",
        "Normal memory allows caching, speculative reads, reordering and write merging, each of which breaks register semantics",
        "Normal memory cannot be written",
        "Device memory uses less power",
      ],
      answerIndex: 1,
      explanation: "A speculative read can pop a FIFO; merged writes lose commands; a cached status register never updates.",
    },
    {
      question: "The kernel changes a page table entry. What must happen before relying on the new mapping?",
      choices: [
        "Nothing; the MMU rereads tables automatically",
        "Invalidate the stale TLB entries (TLBI) followed by DSB and ISB barriers",
        "Reboot",
        "Flush the instruction cache only",
      ],
      answerIndex: 1,
      explanation: "The TLB may still cache the old translation. Invalidation plus barriers make the new entry take effect.",
    },
    {
      question: "In two-stage translation under a hypervisor, what does stage 2 translate?",
      choices: [
        "Virtual addresses to intermediate physical addresses",
        "Intermediate physical addresses (what the guest thinks is physical) to real physical addresses",
        "Physical addresses to virtual addresses",
        "User addresses to kernel addresses",
      ],
      answerIndex: 1,
      explanation: "The guest OS controls stage 1 (VA → IPA); the hypervisor controls stage 2 (IPA → PA), confining the guest to its memory.",
    },
    {
      question: "How should a Linux driver access a peripheral's registers?",
      choices: [
        "Dereference the physical address from the datasheet",
        "Map the region with ioremap (for example devm_platform_ioremap_resource) and use readl/writel on the __iomem pointer",
        "Use memcpy on the physical address",
        "Map /dev/mem from the kernel",
      ],
      answerIndex: 1,
      explanation: "ioremap creates a Device mapping; the accessors do single, correctly sized accesses with the needed ordering barriers.",
    },
  ],
  "soc-boot-flow": [
    {
      question: "Why does the first-stage loader on an application processor run from on-chip SRAM?",
      choices: [
        "SRAM is larger than DRAM",
        "External DRAM is not usable until the loader has configured and trained the DRAM controller",
        "The boot ROM cannot read DRAM addresses",
        "SRAM is non-volatile",
      ],
      answerIndex: 1,
      explanation: "DRAM initialisation and training is one of the first stage's main jobs; until then only on-chip SRAM is available.",
    },
    {
      question: "In the TF-A model, which component stays resident at EL3 and handles PSCI calls from Linux?",
      choices: ["BL2", "BL31", "BL33", "The boot ROM"],
      answerIndex: 1,
      explanation: "BL31 is the EL3 runtime firmware: it switches worlds for TrustZone and serves PSCI requests such as CPU_ON and SYSTEM_RESET.",
    },
    {
      question: "On arm64, how does the bootloader tell the kernel where the device tree is?",
      choices: [
        "Through an environment variable",
        "By passing the DTB's physical address in register x0",
        "The kernel searches memory for it",
        "It is compiled into the kernel",
      ],
      answerIndex: 1,
      explanation: "The arm64 boot protocol puts the DTB physical address in x0 with x1–x3 zero; bootargs live in the DTB's /chosen node.",
    },
    {
      question: "What anchors a secure-boot chain of trust in hardware?",
      choices: [
        "A password in U-Boot",
        "A hash of the root public key in eFuses, checked by the immutable boot ROM against the first-stage image's signing key",
        "A checksum in the kernel",
        "The SD card's write-protect switch",
      ],
      answerIndex: 1,
      explanation: "The ROM and fuses cannot be changed, so they verify the first stage, which verifies the next, and so on up to the root filesystem.",
    },
    {
      question: "A new board prints the first-stage loader banner and then hangs. What is the first thing to suspect?",
      choices: [
        "The kernel device tree",
        "The DRAM configuration or training parameters",
        "The root filesystem",
        "The Linux console driver",
      ],
      answerIndex: 1,
      explanation: "The first stage's main job is DRAM bring-up; a hang right after its banner usually means the DRAM settings do not match the board.",
    },
  ],
  "amba-interconnect": [
    {
      question: "Which AMBA protocol supports many outstanding transactions tagged with IDs?",
      choices: ["APB", "AXI", "AHB-Lite", "None of them"],
      answerIndex: 1,
      explanation: "AXI has independent channels and transaction IDs, so a manager can issue many requests and hide memory latency.",
    },
    {
      question: "On AXI, when does a transfer on a channel take place?",
      choices: [
        "When VALID rises",
        "On a clock edge where both VALID (from the sender) and READY (from the receiver) are high",
        "When READY falls",
        "After a fixed number of cycles",
      ],
      answerIndex: 1,
      explanation: "The VALID/READY handshake lets either side stall; data moves only when both agree on the same edge.",
    },
    {
      question: "An interrupt handler clears a device's status bit and returns, but runs again immediately. On an SoC with posted writes, what fixes it?",
      choices: [
        "A longer delay loop",
        "Reading back from the same device after the clearing write, which cannot complete until the write has arrived",
        "A DSB alone",
        "Raising the interrupt priority",
      ],
      answerIndex: 1,
      explanation: "A posted write may be acknowledged early by a buffer. A barrier waits only for that acknowledgement; a read from the device proves arrival.",
    },
    {
      question: "Why might a display controller flicker when the CPU runs a memory-heavy workload?",
      choices: [
        "The CPU writes to the frame buffer",
        "The display's DMA does not get its bandwidth in time (an underrun); interconnect QoS settings decide who waits",
        "APB is too slow",
        "The MMU is disabled",
      ],
      answerIndex: 1,
      explanation: "Real-time masters need guaranteed bandwidth. QoS signals and interconnect regulation keep bulk traffic from starving them.",
    },
    {
      question: "A buffered write to an invalid address fails. How is this typically reported on Cortex-A and Cortex-M?",
      choices: [
        "As a precise fault on the faulting instruction",
        "As an asynchronous SError (Cortex-A) or an imprecise BusFault (Cortex-M), often several instructions later",
        "It is silently ignored on both",
        "As a page fault",
      ],
      answerIndex: 1,
      explanation: "The CPU has moved on by the time the error response arrives, so the reported instruction is not the culprit.",
    },
  ],
  "soc-power-clocks-resets": [
    {
      question: "What does an isolation cell do in a power-gated SoC?",
      choices: [
        "Keeps register state while power is off",
        "Clamps the outputs of a powered-off domain to fixed values so they do not disturb domains that are still on",
        "Converts voltages between domains",
        "Generates clocks",
      ],
      answerIndex: 1,
      explanation: "Unpowered outputs float. Isolation holds them at defined levels; retention keeps state and level shifters translate voltages.",
    },
    {
      question: "Why should a block's reset usually be released only after its clocks are running?",
      choices: [
        "To save power",
        "Many blocks use synchronous resets that take effect only on clock edges; releasing reset with the clock gated can leave the block half-initialised",
        "Clocks cannot start while reset is asserted",
        "The interconnect requires it",
      ],
      answerIndex: 1,
      explanation: "With synchronous reset logic, no clock means the reset is never properly applied or released.",
    },
    {
      question: "A display driver reprograms a PLL for a new pixel clock, and an unrelated UART starts producing garbage. Why?",
      choices: [
        "The UART was reset",
        "The UART's clock is derived from the same PLL, so changing the PLL changed the UART's rate too",
        "The display uses the UART's pins",
        "PLLs cannot be changed at run time",
      ],
      answerIndex: 1,
      explanation: "Every clock below a PLL or mux changes with it. Shared parents need coordination, which the common clock framework helps enforce.",
    },
    {
      question: "A peripheral's registers read back correctly, but the block never does any work. What is a likely cause?",
      choices: [
        "The bus clock is gated",
        "Its functional (kernel) clock is not enabled, or its reset was never released",
        "The device tree has the wrong compatible string",
        "The MMU maps it as Normal memory",
      ],
      answerIndex: 1,
      explanation: "Register access needs only the bus clock. The block's operation needs its functional clock and reset released.",
    },
    {
      question: "Which Linux debugfs file shows every clock's enable count, rate and parent?",
      choices: [
        "/proc/interrupts",
        "/sys/kernel/debug/clk/clk_summary",
        "/sys/kernel/debug/devices_deferred",
        "/proc/iomem",
      ],
      answerIndex: 1,
      explanation: "clk_summary shows the whole clock tree. pm_genpd_summary shows power domains and devices_deferred lists probes waiting on providers.",
    },
  ],

  "cpu-microarchitecture": [
    {
      question: "Summing bytes ≥ 128 with an `if` takes 66 ms on random data and 13 ms after sorting the same data. What explains the difference?",
      choices: [
        "Sorted data fits in the cache better",
        "Branch prediction: random data makes the branch unpredictable, and each misprediction flushes the wrongly fetched instructions",
        "The sort converts the bytes to integers",
        "The CPU throttles less on sorted data",
      ],
      answerIndex: 1,
      explanation:
        "Both runs touch exactly the same bytes in the same pattern. Sorted data makes the branch a long run of not-taken then taken, which predicts almost perfectly. The measured cost was about 15 cycles per misprediction.",
    },
    {
      question: "At plain -O2 the branchy and branchless versions ran at the same speed even on random data. Most likely reason?",
      choices: [
        "-O2 disables the branch predictor",
        "The compiler applied if-conversion (conditional select) or vectorised the loop, so there was no data-dependent branch left",
        "The data was cached from the previous run",
        "-O2 sorts arrays automatically",
      ],
      answerIndex: 1,
      explanation:
        "Compilers convert simple conditionals to `csel`/`cmov` or SIMD masks. Always read the generated code and measure branch-misses before hand-optimising.",
    },
    {
      question: "Why does an out-of-order core still deliver precise exceptions?",
      choices: [
        "It disables out-of-order execution when an exception is possible",
        "Instructions retire in program order from the reorder buffer, and exceptions are taken at retirement, discarding younger speculative work",
        "Exceptions are handled by a separate in-order core",
        "Precise exceptions are not supported on out-of-order cores",
      ],
      answerIndex: 1,
      explanation:
        "Execution is out of order, but architectural state is committed in order. The ROB and register renaming let the core throw away everything younger than the faulting instruction.",
    },
    {
      question: "Which loop gains least from an out-of-order core's ability to overlap cache misses?",
      choices: [
        "Summing a large array",
        "Walking a linked list, where each node's address comes from the previous load",
        "Copying one buffer to another",
        "Looking up a batch of independent keys in a hash table",
      ],
      answerIndex: 1,
      explanation:
        "A pointer chase is a serial dependency chain: the next address isn't known until the current miss returns, so memory-level parallelism is one.",
    },
    {
      question: "Spectre v1 leaks data because speculatively executed loads…",
      choices: [
        "write the secret to an architectural register that survives the misprediction",
        "leave cache footprints that depend on the secret, which an attacker can detect by timing",
        "bypass the MMU's permission checks permanently",
        "corrupt the branch target buffer",
      ],
      answerIndex: 1,
      explanation:
        "Architectural results are discarded, but microarchitectural state such as cache contents is not. Linux uses `array_index_nospec()` (with `CSDB` on arm64) to stop a bounds check from being speculatively bypassed.",
    },
    {
      question: "Why do hard real-time controllers often use in-order Cortex-R or Cortex-M cores with TCM rather than a faster out-of-order Cortex-A?",
      choices: [
        "Out-of-order cores cannot run C code",
        "In-order pipelines and tightly coupled memory make worst-case execution time much easier to bound, which matters more than average speed",
        "Cortex-A cores have no interrupts",
        "TCM is larger than DRAM",
      ],
      answerIndex: 1,
      explanation:
        "Speculation, deep queues and caches add large, history-dependent timing variation. Certification needs a defensible WCET, and determinism wins.",
    },
  ],

  "coherence-and-barriers": [
    {
      question: "Core 0 holds line X in Modified. Core 1 reads X under MESI. What happens?",
      choices: [
        "Core 1 reads stale memory and Core 0 stays Modified",
        "Core 0 supplies the dirty data (writing it back under MESI); both end in Shared",
        "Core 0's copy is invalidated and Core 1 gets Exclusive",
        "The read stalls until Core 0 evicts the line naturally",
      ],
      answerIndex: 1,
      explanation:
        "The snoop finds the dirty copy, and the data is supplied and memory updated. Both copies become Shared. MOESI avoids the write-back by moving Core 0 to Owned.",
    },
    {
      question: "Why does a heavily contended atomic counter scale badly across cores even with LSE atomics?",
      choices: [
        "Atomic instructions disable interrupts",
        "Every update needs the line exclusively, so the line migrates between caches on each operation, costing an interconnect round trip",
        "LSE atomics are microcoded",
        "Atomics bypass the cache entirely",
      ],
      answerIndex: 1,
      explanation:
        "Coherence serialises writes to one line. Per-CPU counters summed on read avoid the ping-pong.",
    },
    {
      question: "Why does Cortex-M code put `__DSB()` immediately before `__WFI()`?",
      choices: [
        "WFI is not allowed without a barrier",
        "DSB waits until preceding memory accesses complete, so writes still in buffers (for example to a peripheral that should wake the core) finish before the core sleeps",
        "DSB flushes the instruction pipeline so WFI is fetched again",
        "It clears pending interrupts",
      ],
      answerIndex: 1,
      explanation: "DMB only orders accesses; DSB waits for completion. ISB is the pipeline flush. Sleeping with a write still buffered can leave a peripheral unconfigured or a wake-up condition unarmed.",
    },
    {
      question: "On arm64 Linux, which instruction does `dma_wmb()` emit, and why is it preferred over `wmb()` for ordering descriptor writes in coherent memory?",
      choices: [
        "`dsb st`; it is stronger",
        "`dmb oshst`; it orders the stores for DMA-capable observers without waiting for completion, so it is cheaper",
        "`isb`; it flushes the pipeline",
        "No instruction; it is a compiler barrier",
      ],
      answerIndex: 1,
      explanation:
        "From `arch/arm64/include/asm/barrier.h`: `__dma_wmb()` is `dmb(oshst)`, while `__wmb()` is `dsb(st)`. Ordering is all a descriptor-then-OWN sequence needs.",
    },
    {
      question: "A driver writes a descriptor, then rings the doorbell with `writel_relaxed()`. What ordering is missing?",
      choices: [
        "None: MMIO writes are always ordered after memory writes",
        "`writel_relaxed()` does not order earlier writes to DMA memory before the MMIO write, so the device may fetch a stale descriptor; use `writel()` or add a barrier",
        "The doorbell needs `readl()` first",
        "The descriptor must be marked volatile",
      ],
      answerIndex: 1,
      explanation:
        "On arm64, `writel()` issues `dma_wmb()` before the store. `_relaxed` accessors only keep ordering against other MMIO to the same device.",
    },
    {
      question: "Why do Neoverse servers and large automotive SoCs use directory-based coherence (home nodes with snoop filters) rather than broadcast snooping?",
      choices: [
        "Directories need no extra hardware",
        "Broadcasting every miss to every cache stops scaling beyond a few cores; a home node tracks which caches hold each line and sends targeted snoops",
        "Snooping cannot keep caches coherent at all",
        "Directories remove the need for memory barriers",
      ],
      answerIndex: 1,
      explanation: "Snooping (for example Arm ACE with CCI) is simple and fast for a few cores. CHI with CMN mesh interconnects uses home nodes and snoop filters so coherence traffic stays proportional to actual sharing.",
    },
  ],

  "cache-aware-programming": [
    {
      question: "A random pointer chase takes 1.4 ns per load with a 32 KiB working set and about 200 ns with 128 MiB. What does the jump reflect?",
      choices: [
        "Compiler optimisation turning off for large arrays",
        "Leaving the caches: the large working set misses in every cache level and the TLB, so each load waits for DRAM and page walks",
        "Thermal throttling",
        "The array being swapped to disk",
      ],
      answerIndex: 1,
      explanation:
        "Latency steps up at each cache boundary. A dependent chase can't overlap misses, so it exposes the full DRAM and TLB-miss latency.",
    },
    {
      question: "Summing one float field across 4 M 32-byte structs takes 13.5 ms; with a separate float array it takes 4.1 ms. Why?",
      choices: [
        "Floats in structs are slower to add",
        "The AoS loop fetches 32 bytes per element but uses 4, wasting bandwidth; SoA uses every fetched byte and vectorises",
        "SoA arrays are allocated in faster memory",
        "AoS prevents the use of the FPU",
      ],
      answerIndex: 1,
      explanation:
        "Memory moves in lines. Layout should follow the hot loop's access pattern. SoA wins when you touch one field across many elements.",
    },
    {
      question: "Two threads each increment their own `atomic_ulong`, declared next to each other. Padding each to 64 bytes made it 12× faster. What was the problem?",
      choices: [
        "Atomic contention on the same variable",
        "False sharing: both counters lived in one cache line, which bounced between cores on every increment",
        "The scheduler put both threads on one core",
        "Unaligned atomics",
      ],
      answerIndex: 1,
      explanation:
        "Each variable had one writer, but coherence tracks whole lines. `perf c2c` identifies such lines by HITM events.",
    },
    {
      question: "With 1,536 TLB entries and 4 KiB pages, roughly what is the TLB reach, and what increases it?",
      choices: [
        "6 MiB; huge pages (2 MiB) multiply the reach per entry",
        "1.5 MiB; more cache ways",
        "6 GiB; nothing is needed",
        "64 KiB; disabling the MMU",
      ],
      answerIndex: 0,
      explanation:
        "1,536 × 4 KiB = 6 MiB. With 2 MiB pages the same entries cover gigabytes, which is why databases, GPU drivers and HPC code use huge pages.",
    },
    {
      question: "A matrix transpose of a 4096 × 4096 float array is slow. Which change most directly improves cache behaviour?",
      choices: [
        "Use `double` instead of `float`",
        "Process it in tiles small enough that each tile's source and destination lines stay in cache while being reused",
        "Add `volatile` to the arrays",
        "Unroll the inner loop by 64",
      ],
      answerIndex: 1,
      explanation:
        "One side of a transpose is always strided. Blocking keeps the touched lines resident until all their elements are used. It is the same idea as GPU shared-memory tiling.",
    },
    {
      question: "On a Cortex-M7 control loop with a strict deadline, where should the ISR code, stack and hot state usually live?",
      choices: [
        "External SDRAM, since it is largest",
        "ITCM/DTCM: single-cycle, deterministic memory that does not depend on cache state",
        "Flash with the cache disabled",
        "Anywhere, because the cache makes it irrelevant",
      ],
      answerIndex: 1,
      explanation:
        "Caches help the average case but make the worst case depend on history. TCM gives fixed latency, which is what the timing analysis needs.",
    },
  ],
  "gic-interrupt-controller": [
    {
      question: "In GICv3, which block holds the enable, priority and routing configuration for a UART's shared peripheral interrupt (SPI)?",
      choices: [
        "The CPU interface system registers of the CPU that will handle it",
        "The distributor (GICD), including GICD_IROUTER for the target affinity",
        "The redistributor of CPU 0",
        "The ITS device table",
      ],
      answerIndex: 1,
      explanation:
        "SPIs are system-wide, so the distributor owns them and routes each one by affinity (GICD_IROUTER<n>). Redistributors hold each CPU's private SGIs, PPIs and LPI tables; the CPU interface is for acknowledge, EOI and masking.",
    },
    {
      question: "A device tree node says `interrupts = <GIC_SPI 42 IRQ_TYPE_LEVEL_HIGH>`. Which INTID does the handler read from ICC_IAR1_EL1?",
      choices: ["42", "74", "58", "10"],
      answerIndex: 1,
      explanation:
        "The device tree cell is the SPI number, and SPIs start at INTID 32, so 32 + 42 = 74. Mixing up the SPI number and the INTID is a classic bring-up bug.",
    },
    {
      question: "A device holds its interrupt line high until every status bit is read. Device tree configures it as IRQ_TYPE_EDGE_RISING. Under load the device occasionally stops being serviced. Why?",
      choices: [
        "The GIC drops edges faster than 1 MHz",
        "A second event while the line is still high produces no new rising edge, so the GIC never sees another interrupt",
        "Edge interrupts cannot be routed to CPUs other than CPU 0",
        "The priority of edge interrupts is always the lowest",
      ],
      answerIndex: 1,
      explanation:
        "An edge-configured input latches only transitions. If new status arrives before the line falls, it stays high, no edge occurs and the event is never signalled. Describe level outputs as level (and use IRQF_ONESHOT with a threaded handler) so the interrupt re-fires while any status remains.",
    },
    {
      question: "How does a PCIe MSI become an interrupt on a GICv3 system with an ITS?",
      choices: [
        "The device pulls a dedicated SPI line that the distributor routes",
        "The device writes its EventID to GITS_TRANSLATER; the ITS uses DeviceID + EventID to find an LPI and a target collection",
        "The root complex sends an SGI to the target CPU",
        "The SMMU raises a PPI on the CPU that owns the device",
      ],
      answerIndex: 1,
      explanation:
        "An MSI is a memory write. The ITS combines the DeviceID (derived from the Requester ID through msi-map or IORT) with the EventID, looks them up in the device's interrupt translation table and sets an LPI pending at the redistributor chosen by the collection.",
    },
    {
      question: "A driver disables an LPI by clearing its enable bit in the LPI configuration table in memory, but the interrupt keeps arriving. What did it forget?",
      choices: [
        "To write GICD_ICENABLER for the LPI",
        "To send an ITS INV (or INVALL) followed by SYNC so the redistributor reloads the cached configuration",
        "To set ICC_PMR_EL1 to 0",
        "To clear GICR_WAKER.ProcessorSleep",
      ],
      answerIndex: 1,
      explanation:
        "LPI configuration lives in memory and redistributors may cache it. Changes take effect only after an invalidate command for that LPI (or all of them) and a SYNC to wait for it. GICD enable registers do not cover LPIs.",
    },
    {
      question: "A secondary CPU comes up but never takes any interrupt, not even its timer PPI. The GIC dump shows the timer interrupt pending at that CPU. Which step was most likely missed in that CPU's bring-up?",
      choices: [
        "Writing the SPI's GICD_IROUTER",
        "Waking its redistributor (clear GICR_WAKER.ProcessorSleep) and enabling Group 1 at its CPU interface (ICC_IGRPEN1_EL1)",
        "Programming the ITS collection table",
        "Setting the distributor's RWP bit",
      ],
      answerIndex: 1,
      explanation:
        "PPIs never pass through the distributor. Each CPU must wake its own redistributor and open its CPU interface (SRE, PMR, IGRPEN1). A pending but undelivered PPI points at that per-CPU setup.",
    },
  ],
};
