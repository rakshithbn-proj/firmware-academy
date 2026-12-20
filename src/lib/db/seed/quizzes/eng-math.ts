import type { QuizQuestion } from "../../schema";

export const engMathQuizzes: Record<string, QuizQuestion[]> = {

  "fixed-and-floating-point": [
    {
      question: "What is the correct way to multiply two Q15 values a and b?",
      choices: [
        "(a * b) >> 15 in 16-bit arithmetic",
        "Widen to 32 bits, add 1 << 14 to round, shift right by 15, then saturate (−1 × −1 must clamp to 0x7FFF)",
        "Convert both to float and back",
        "a * b, with no shift",
      ],
      answerIndex: 1,
      explanation: "Q15 × Q15 is a Q30 product needing 32 bits. Rounding avoids bias, and saturation handles the single overflow case, +1.",
    },
    {
      question: "Adding the Q15 values 0.75 and 0.75 without saturation gives what?",
      choices: ["1.5", "0.99997", "−0.5, because the sum wraps around", "0"],
      answerIndex: 2,
      explanation: "The 16-bit sum wraps and the sign flips, which in a control loop reverses the output. Saturating arithmetic clamps to 0x7FFF instead.",
    },
    {
      question: "Why does `16777216.0f + 1.0f == 16777216.0f` hold in C?",
      choices: [
        "A compiler bug",
        "A float has a 24-bit significand, so above 2²⁴ consecutive floats are 2 apart and the +1 rounds away",
        "Floats cannot store integers",
        "Overflow to infinity",
      ],
      answerIndex: 1,
      explanation: "Relative precision is about 1 part in 10⁷. Integers above 2²⁴ are no longer all representable in a float.",
    },
    {
      question: "A float accumulator adds 0.1 s every tick for 100 hours. The lesson measured 347,024.8 s instead of 360,000 s. What is the best fix?",
      choices: [
        "Use a larger float constant",
        "Count integer ticks and convert to seconds only when needed (or at least use double or Kahan summation)",
        "Reset the accumulator every hour",
        "Use −ffast-math",
      ],
      answerIndex: 1,
      explanation: "As the total grows, the spacing between floats grows, and each small addition rounds badly. Integer tick counts accumulate no error.",
    },
    {
      question: "On a Cortex-M4F with a single-precision FPU, why is `float y = x * 0.5;` slower than `float y = x * 0.5f;`?",
      choices: [
        "It isn't; they compile identically",
        "0.5 is a double constant, so x is promoted and the multiply happens in double precision, which the M4F emulates in software",
        "0.5f uses a lookup table",
        "Floats are always slower than integers",
      ],
      answerIndex: 1,
      explanation: "Unsuffixed literals are double. On single-precision FPUs, enable -Wdouble-promotion and use f-suffixed constants.",
    },
    {
      question: "The Patriot failure at Dhahran in 1991 came from multiplying a tick count by 0.1 stored in a 24-bit register. Why did the error matter after 100 hours?",
      choices: [
        "The register overflowed",
        "0.1 is not exactly representable; the chopped value was low by about 9.5 × 10⁻⁸ per tick, which accumulated to about 0.34 s after 3.6 million ticks, enough to shift the tracking range gate off the target",
        "A NaN propagated",
        "The clock crystal was faulty",
      ],
      answerIndex: 1,
      explanation: "The lesson's program reproduces the GAO's figure of 0.3433 s. Error growth must be analysed against the maximum operating time.",
    },
  ],

  "performance-math": [
    {
      question: "A 1080p30 camera outputs YUV 4:2:2 (2 bytes per pixel). What is its raw data rate?",
      choices: ["About 12 MB/s", "About 124 MB/s (about 995 Mb/s)", "About 1.24 GB/s", "About 62 MB/s"],
      answerIndex: 1,
      explanation: "1920 × 1080 × 2 × 30 = 124.4 MB/s. That is nearly all of gigabit Ethernet before overhead, so it needs compression or a faster link.",
    },
    {
      question: "An NVMe device must sustain 500,000 IOPS, and each command takes 100 µs. How many commands must be outstanding?",
      choices: ["5", "50", "500", "5,000"],
      answerIndex: 1,
      explanation: "Little's law: L = λW = 500,000/s × 100 µs = 50.",
    },
    {
      question: "A device allows at most 8 outstanding reads, and each takes 2 µs. What is the maximum read rate?",
      choices: ["16 million/s", "4 million/s", "500,000/s", "Unlimited, if the link is fast"],
      answerIndex: 1,
      explanation: "Throughput = concurrency ÷ latency = 8 ÷ 2 µs. Concurrency limits throughput when latency is fixed.",
    },
    {
      question: "An M/M/1 server's utilisation rises from 50 % to 90 %. How does the mean response time change?",
      choices: [
        "It increases by 1.8×",
        "It increases by 5×: S/(1 − ρ) goes from 2S to 10S",
        "It stays the same",
        "It halves",
      ],
      answerIndex: 1,
      explanation: "The lesson's simulation matched the formula closely: 2.00 and 10.00. At 99 % it is about 100S.",
    },
    {
      question: "Compared with random (exponential) service times, how do fixed service times affect queueing delay at the same utilisation?",
      choices: [
        "No effect",
        "They halve the queueing delay (M/D/1 compared with M/M/1)",
        "They double it",
        "They remove queueing entirely",
      ],
      answerIndex: 1,
      explanation: "Variability costs latency. Reducing variability through pacing, batching and fixed-size work shortens queues.",
    },
    {
      question: "In the lesson's measurement, linear search beat binary search up to about 16 elements. Why?",
      choices: [
        "Binary search is incorrect for small arrays",
        "Linear search is branch-predictable and streams through memory; binary search's data-dependent branches mispredict, so constant factors dominate at small n",
        "Linear search is O(log n)",
        "The compiler removed the binary search",
      ],
      answerIndex: 1,
      explanation: "Big-O decides at scale: by 4,096 elements binary search was 8× faster. Measure at the sizes you actually use.",
    },
  ],
};
