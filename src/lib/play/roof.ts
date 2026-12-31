import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md. All times are computed in roof-model.ts, except the profiler's 85 %.
export const gpuPerformance: PlayLesson = {
  slug: "gpu-performance-analysis",
  title: "The fast chip that had to wait",
  minutes: 7,
  thread: { name: "loop", md: "`y[i] = a * x[i] + y[i]`" },
  screens: [
    {
      kind: "context",
      where: "A program with one long loop: `y[i] = a * x[i] + y[i]`, for 67 million numbers. You move it to a big GPU.",
      happening:
        "The GPU can do 19.5 million million calculations per second. Your loop gets **1.3 %** of that. Is the code bad? You'll follow this one loop through the whole lesson.",
      words: [
        { term: "Kernel", meaning: "a program that runs on the GPU. Here it's this loop, spread over thousands of threads." },
        { term: "FLOP", meaning: "one calculation with a decimal number, such as one `*` or one `+`." },
        { term: "Bandwidth", meaning: "how many bytes per second a memory or a cable can move." },
      ],
      why: "\"This kernel is slow. What do you do?\" is a standard question. Good candidates calculate first, and only then open a tool.",
      watch: "what has to wait for what.",
    },
    { kind: "scene", title: "Two times", scene: "roof-two" },
    {
      kind: "scene",
      title: "Who waits for whom?",
      md: "Our loop does 2 FLOPs for 12 bytes. That's 0.17 FLOPs per byte. Other kernels calculate more with each byte. Choose one.",
      scene: "roof-ask",
    },
    {
      kind: "fix",
      title: "Make the loop faster",
      md: "After this loop, the program runs a second one over the same list: `y[i] = b * y[i]`. The first one moves 12 bytes per round, the second one 8. How do you get both done sooner?",
      choices: [
        {
          md: "Buy a GPU with twice as many cores to calculate",
          verdict: "No change",
          right: false,
          why: "The cores are waiting already. Twice as many of them would wait for the same memory.",
        },
        {
          md: "Do both steps in one loop",
          verdict: "Fewer bytes",
          right: true,
          why: "Then `y` is read and written once, not twice. That's 12 bytes instead of 20 for the same calculations. When memory is the limit, **move fewer bytes**.",
        },
        {
          md: "Find a faster instruction for `*` and `+`",
          verdict: "0.007 ms",
          right: false,
          why: "That's all the calculating there is. Even if it took no time, nobody would notice.",
        },
      ],
    },
    { kind: "scene", title: "Same loop, one more trap", scene: "roof-copy" },
    {
      kind: "steps",
      title: "Read the timeline",
      md: "A **profiler** is a tool that measures where the time goes. Look at the whole program first, and at one kernel only after that.",
      code: "whole program\n  copy x and y in    21.5 ms\n  kernel              0.6 ms\n  copy y out         10.7 ms\n\ninside the kernel\n  memory busy        85 %\n  calculating         1 %",
      steps: [
        { md: "The copy to the GPU. The longest part by far.", line: 2 },
        { md: "Your loop. On paper it was 0.52 ms, so this is good.", line: 3 },
        { md: "The result goes back. Half as many bytes, half the time.", line: 4 },
        { md: "In the kernel, the memory is busy 85 % of the time. On paper it was 100 %, but in practice it's hardly ever more than this. So there's little left to gain in the **kernel**.", line: 7 },
      ],
      end: "33 ms in all, and 32 of them are copying.",
    },
    {
      kind: "fix",
      title: "What do you change?",
      md: "The program takes 33 ms: 21.5 in, 0.6 for the kernel, 10.7 out. After this loop, there are ten more steps with the same lists. What helps most?",
      choices: [
        {
          md: "Make the kernel twice as fast",
          verdict: "Saves 0.3 ms",
          right: false,
          why: "That's 1 % of the whole. The kernel isn't what you're waiting for.",
        },
        {
          md: "Leave the lists on the GPU, and do all the steps there",
          verdict: "Copied only once",
          right: true,
          why: "The copy is the longest part, so do it **once** and use it for all eleven steps.",
        },
        {
          md: "Copy in pieces, and let the kernel start on the first one",
          verdict: "About 24 ms",
          right: false,
          why: "Better: kernel and copying back hide behind the copy in. But the longest part still decides, and that's 21.5 ms.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "A kernel is slower than you expected. How do you go about it?",
      answer:
        "First I look at the timeline of the **whole program**. Often the kernel isn't the problem, but the copies to the GPU and back.\n\nIf it is the kernel, I calculate on paper: how many FLOPs, how many bytes. From that I get two times, one for calculating and one for moving bytes. The **longer** one is the best this kernel can do.\n\nIf it's the memory, I move fewer bytes, for example by joining loops. If it's the calculating, I look for cheaper instructions.\n\nI change one thing at a time, and compare with the number from paper. So I also know when to stop.",
      left: "the roofline drawing, the speeds of PCIe and NVLink, overlapping copies in code, and how to read NVIDIA's profilers",
    },
  ],
};
