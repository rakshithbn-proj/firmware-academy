import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md. The log line is amdgpu's, from the written lesson.
export const gpuSync: PlayLesson = {
  slug: "gpu-sync-and-recovery",
  title: "The job that never said done",
  minutes: 7,
  thread: { name: "job", md: "number 88215, a very small one" },
  screens: [
    {
      kind: "context",
      where: "A Linux PC with a GPU. You look after the GPU's driver, and you changed something in it last week.",
      happening:
        "Every few hours, the screen **freezes for ten seconds**. Then it goes on as if nothing had happened. The log names one job: number 88215. You'll follow this job through the whole lesson.",
      words: [
        { term: "Driver", meaning: "the part of Linux that sends jobs to the GPU. It runs on the CPU, the normal processor." },
        { term: "Doorbell", meaning: "an address in the GPU. The driver writes to it to say: there's new work in memory." },
        { term: "Fence", meaning: "a place in memory where the GPU writes the number of the last job it has **finished**." },
      ],
      why: "\"How is a job sent, how do you know that it's done, and what if it hangs?\" is the classic question for GPU driver jobs.",
      watch: "the two numbers: sent and finished.",
    },
    { kind: "scene", title: "Every job has a number", scene: "fence-count" },
    {
      kind: "steps",
      title: "Read the log",
      md: "This is what the driver wrote after the ten seconds:",
      code: "ring gfx timeout,\n  signaled seq=88214,\n  emitted seq=88215\nring gfx reset succeeded",
      steps: [
        { md: "A **timeout**: the oldest job wasn't done after ten seconds. *Ring* is the driver's word for a queue, and *gfx* means graphics.", line: 1 },
        { md: "*Signaled* means finished. The last number in the fence: 88214, or `0x15896`.", line: 2, type: "done", hex: "15896" },
        { md: "*Emitted* means sent: 88215, or `0x15897`. Exactly **one job** is missing.", line: 3, type: "sent", hex: "15897" },
        { md: "The driver has reset the queue, and since then it has worked again.", line: 4 },
      ],
      end: "All jobs up to 88214 are fine. So look closely at 88215.",
    },
    {
      kind: "fix",
      title: "What happened to 88215?",
      md: "Job 88215 only paints an area in one colour. That normally takes a few microseconds. After ten seconds, the fence still says 88214. What's the most likely story?",
      choices: [
        {
          md: "It was still working after ten seconds",
          verdict: "Too small for that",
          right: false,
          why: "There's nothing in it that could take so long. That would be a likely story for a big job with a loop.",
        },
        {
          md: "It never ran at all",
          verdict: "Very likely",
          right: true,
          why: "It's tiny, the GPU works well before and after, and only the **last** job sent is missing. So look at how the job was **sent**.",
        },
        {
          md: "It was done, but the driver missed the message",
          verdict: "The number would tell",
          right: false,
          why: "The driver also looks at the fence by itself from time to time. After ten seconds it would have seen 88215 there.",
        },
      ],
    },
    { kind: "scene", title: "The bell before the letter", scene: "fence-early" },
    {
      kind: "scene",
      title: "How big a reset?",
      md: "When a job hangs, the driver has to get the GPU going again. Three ways, from small to big. See who loses something.",
      scene: "fence-reset",
    },
    { kind: "scene", title: "Same numbers, one more trap", scene: "fence-wrap" },
    {
      kind: "fix",
      title: "Is my job done?",
      md: "The driver waits for one job. `done` is the number in the fence. `int32_t` is a 32-bit number that can be negative. Which test is right for **every** job?",
      choices: [
        {
          md: "`done >= job`",
          verdict: "Until it starts again at 0",
          right: false,
          why: "For job `0xFFFFFFFF`, a fence of 1 looks smaller. The driver would wait for a job that's long done.",
        },
        {
          md: "`done == job`",
          verdict: "Can jump over it",
          right: false,
          why: "The GPU may have finished two more jobs before the driver looks. Then `done` is already further, and is never equal again.",
        },
        {
          md: "`(int32_t)(done - job) >= 0`",
          verdict: "Always right",
          right: true,
          why: "It asks **how far apart** the two are. If the fence is still one behind, that gives -1: not done. 1 - `0xFFFFFFFF` gives 2: done.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How is a GPU job sent and finished, and what happens if it hangs?",
      answer:
        "The driver writes the commands into a queue in memory. Then comes a **barrier**, so that they've really arrived, and then the doorbell.\n\nEvery job has a number. When it's done, the GPU writes that number into the **fence** and raises an interrupt. The driver then knows that all jobs up to this number are done. It compares by subtracting, because the numbers start again at 0.\n\nIf the oldest job isn't done after a time limit, the driver first writes down what the GPU was doing, so that you can find the cause. Then it resets as **little** as possible: the job, then its queue, then the whole GPU.\n\nThe job that hung is reported as failed. Nobody may wait for a fence for ever.",
      left: "the order of writes on PCIe, fences that several drivers share, the driver's code, and errors in the GPU's memory",
    },
  ],
};
