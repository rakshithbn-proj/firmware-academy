import type { QuizQuestion } from "../../schema";

export const gpuSemiconductorQuizzes: Record<string, QuizQuestion[]> = {
  "gpu-architecture-overview": [
    {
      question: "Threads in one warp take different sides of an if/else. What happens on a SIMT GPU?",
      choices: [
        "Each thread runs its branch in parallel at full speed",
        "Both paths execute one after the other with inactive lanes masked, wasting throughput",
        "The GPU raises an exception",
        "The warp is split across two shader cores",
      ],
      answerIndex: 1,
      explanation: "A warp issues one instruction for all lanes; divergent paths are serialised with masking.",
    },
    {
      question: "How do GPUs mainly hide long memory latency?",
      choices: [
        "Very large out-of-order windows per thread",
        "Keeping many warps resident and switching to a ready one each cycle",
        "Running at a higher clock than CPUs",
        "Prefetching the entire framebuffer into L1",
      ],
      answerIndex: 1,
      explanation: "Massive multithreading lets the scheduler issue from another warp while some wait on memory.",
    },
    {
      question: "Which resource limits occupancy (resident warps per core)?",
      choices: ["Registers per thread and shared memory per block", "The PCIe link width", "The size of the display", "The number of video engines"],
      answerIndex: 0,
      explanation: "Each resident warp needs registers and shared memory; when they run out, fewer warps fit.",
    },
    {
      question: "Which job typically belongs to firmware on a GPU's embedded microcontrollers?",
      choices: [
        "Compiling shaders",
        "Fetching commands from ring buffers, scheduling engines, power management and secure boot",
        "Rendering web pages",
        "Running the operating system's window manager",
      ],
      answerIndex: 1,
      explanation: "Command processors, power controllers and security processors all run firmware loaded and authenticated at boot.",
    },
    {
      question: "How does the host driver usually communicate with GPU firmware?",
      choices: ["Over a UART console", "Through mailboxes, doorbell registers and shared-memory queues", "Through the shader cores", "Only at boot via fuses"],
      answerIndex: 1,
      explanation: "Doorbells signal new work, and mailboxes plus shared-memory queues carry commands, replies and telemetry.",
    },
  ],
  "power-thermal-management": [
    {
      question: "Why is lowering voltage the strongest lever for dynamic power?",
      choices: ["Dynamic power is proportional to V²", "Voltage controls the fan speed", "Leakage stops entirely at low voltage", "Frequency doesn't affect power"],
      answerIndex: 0,
      explanation: "P_dyn ≈ α·C·V²·f; halving V cuts dynamic power by about 4× (at a frequency the lower voltage supports).",
    },
    {
      question: "What is the safe order when raising performance to a higher operating point?",
      choices: [
        "Raise frequency, then voltage",
        "Raise voltage, wait for it to settle, then raise frequency",
        "Change both in the same register write",
        "Lower voltage first",
      ],
      answerIndex: 1,
      explanation: "Logic must never run faster than its voltage supports; going down is the reverse (frequency first).",
    },
    {
      question: "When does power gating a block save energy?",
      choices: [
        "Always, even for a microsecond of idle time",
        "When the idle period exceeds the break-even time that recoups the entry/exit energy",
        "Only when the temperature is above the limit",
        "Never: clock gating is always better",
      ],
      answerIndex: 1,
      explanation: "Saving state, powering up and restoring cost energy and time; short idle periods can cost more than they save.",
    },
    {
      question: "A thermal sensor starts reading implausible values. What should the firmware do?",
      choices: [
        "Ignore the sensor and keep the current clocks",
        "Treat it as hot and drop to a conservative operating point, and flag the fault",
        "Disable the hardware thermal trip",
        "Raise the fan speed to zero to save power",
      ],
      answerIndex: 1,
      explanation: "Fail safe: an untrustworthy sensor must not be allowed to permit overheating.",
    },
    {
      question: "Why keep an independent hardware thermal trip when firmware already controls temperature?",
      choices: [
        "Regulations require two fans",
        "It protects the silicon even if the firmware hangs, crashes or is misconfigured",
        "It makes DVFS faster",
        "It reduces leakage",
      ],
      answerIndex: 1,
      explanation: "Defence in depth: the last line of protection must not depend on software working.",
    },
  ],
};
