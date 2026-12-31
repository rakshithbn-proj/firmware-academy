import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md. The numbers are for one core (SM) of an NVIDIA A100-class GPU.
export const gpuSimt: PlayLesson = {
  slug: "gpu-simt-and-occupancy",
  title: "The filter that did everything twice",
  minutes: 7,
  thread: { name: "filter", md: "one small program for every pixel" },
  screens: [
    {
      kind: "context",
      where: "A program that changes pictures on a GPU. Your filter makes every second pixel brighter, and the others darker.",
      happening:
        "Before, it made all pixels brighter. Now each pixel still gets only one of the two, so the work is the same. But it takes **twice as long**. You'll follow this one filter through the whole lesson.",
      words: [
        { term: "Kernel", meaning: "a small program that runs on a GPU. (It has nothing to do with the Linux kernel.) Our filter is one." },
        { term: "Thread", meaning: "one run of the kernel. Here, each thread does one pixel." },
        { term: "Warp", meaning: "32 threads that the GPU always runs **together**." },
      ],
      why: "Interviews for GPU jobs start here, because everything else about a GPU's speed follows from it.",
      watch: "what the 32 threads of a warp do at the same moment.",
    },
    { kind: "scene", title: "All in step", scene: "warp-step" },
    {
      kind: "scene",
      title: "Who goes which way?",
      md: "Two warps, 64 pixels. Green ones get brighter, the others darker. Choose which pixels get brighter, and see what each warp has to do.",
      scene: "warp-split",
    },
    {
      kind: "fix",
      title: "Make the filter faster",
      md: "Every second pixel has to get brighter. That's what the customer wants. What do you do?",
      choices: [
        {
          md: "Give the work to twice as many warps",
          verdict: "The same per pixel",
          right: false,
          why: "Each of them still has bright **and** dark pixels, so each still needs both turns, with half its threads waiting.",
        },
        {
          md: "Give each warp only pixels of one kind",
          verdict: "One turn each",
          right: true,
          why: "A thread doesn't have to do the pixel with its own number. One warp takes 32 bright pixels, the next one 32 dark ones. Inside a warp, all agree.",
        },
        {
          md: "Make the brighter part run in half the time",
          verdict: "Only a quarter less",
          right: false,
          why: "It helps a little. But every warp still goes through both parts, one after the other.",
        },
      ],
    },
    { kind: "scene", title: "While one warp waits", scene: "warp-wait" },
    {
      kind: "scene",
      title: "How many fit?",
      md: "Every thread keeps its numbers in **registers**. One core has `0x10000` of them, for all its warps. It has room for 64 warps at most. How many registers does each thread need?",
      scene: "warp-fit",
    },
    {
      kind: "fix",
      title: "The little counter",
      md: "The filter also reads a lot from memory. Somebody adds a counter to find a bug. Now each thread needs 34 registers instead of 32, and the filter takes a third longer. Why?",
      choices: [
        {
          md: "Counting takes that long",
          verdict: "It's one addition",
          right: false,
          why: "One more instruction is nothing next to hundreds of clocks of waiting for memory.",
        },
        {
          md: "Only 48 warps fit now, not 64",
          verdict: "That's why",
          right: true,
          why: "Two more registers per thread push every warp up to the next step, `0x500`. Fewer warps means: more often, **all** of them wait for memory at once.",
        },
        {
          md: "The counter makes the threads go different ways",
          verdict: "There's no if",
          right: false,
          why: "All threads count, so they stay in step. Only an `if` that they answer differently splits a warp.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What limits how many warps fit on a core, and is more always better?",
      answer:
        "Each core has a fixed number of places for warps, 64 on many NVIDIA GPUs. How many really fit depends on the **registers** each thread needs. How full the core is, is called **occupancy**.\n\nIt matters because memory is slow. While one warp waits, the core runs another one. With too few warps, all of them wait at the same time, and the core does nothing.\n\nBut more isn't always better. If the kernel calculates a lot and hardly reads memory, a few warps keep the core busy.\n\nAnd I'd check for an `if` that splits warps, because then each warp does both sides, one after the other.",
      left: "how to calculate occupancy with shared memory too, and what to look for in NVIDIA's tools",
    },
  ],
};
