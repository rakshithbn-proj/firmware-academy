import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md. Sector and bank sizes are NVIDIA's.
export const gpuMemory: PlayLesson = {
  slug: "gpu-memory-hierarchy",
  title: "The red that cost eight times too much",
  minutes: 7,
  thread: { name: "red", md: "one number, 4 bytes, out of every pixel" },
  screens: [
    {
      kind: "context",
      where: "A program on a GPU that looks at a picture and works out how red it is.",
      happening:
        "It adds up the red number of every pixel. That's hardly any work. But it's **eight times slower** than you worked out. You'll follow this red number through the whole lesson.",
      words: [
        { term: "Warp", meaning: "32 threads that the GPU runs together. Here, each thread reads the red of one pixel." },
        { term: "Pixel", meaning: "here a struct of `0x40` bytes: red, green, blue, and a lot of extra numbers." },
        { term: "Sector", meaning: "the smallest piece that the memory hands out: `0x20` bytes. Never less." },
      ],
      why: "Most GPU programs are limited by memory. Interviewers want to see that you can work this out on paper.",
      watch: "how many of the fetched bytes are really used.",
    },
    { kind: "scene", title: "Never less than a sector", scene: "red-sector" },
    {
      kind: "scene",
      title: "How far apart?",
      md: "A warp reads 32 numbers of 4 bytes. That's `0x80` useful bytes. Choose how far each number is from the next.",
      scene: "red-apart",
    },
    {
      kind: "fix",
      title: "A better place for red",
      md: "Our reds are `0x40` bytes apart. You may change how the picture lies in memory. What helps most?",
      choices: [
        {
          md: "Make a pixel smaller: `0x20` bytes instead of `0x40`",
          verdict: "Still 32 sectors",
          right: false,
          why: "Each red still has a sector of its own. You saw it: at `0x20`, nothing gets better.",
        },
        {
          md: "Put all reds next to each other, then all greens, and so on",
          verdict: "4 sectors",
          right: true,
          why: "Now each red is 4 bytes from the next, and every fetched byte is used. It's called a **struct of arrays**.",
        },
        {
          md: "Use more warps",
          verdict: "The memory is the limit",
          right: false,
          why: "Every warp still fetches eight times more than it needs. More of them just wait longer.",
        },
      ],
    },
    { kind: "scene", title: "A place that's nearer", scene: "red-near" },
    { kind: "scene", title: "Same red, one more trap", scene: "red-banks" },
    {
      kind: "fix",
      title: "A bigger block",
      md: "Your next block has rows of 64 reds, and it's read by columns too. Shared memory still has 32 banks. How long do you make each row in shared memory?",
      choices: [
        {
          md: "64, because that's what you need",
          verdict: "32 turns",
          right: false,
          why: "64 is two times 32. So every row starts in the same bank again, and the whole column sits in one bank.",
        },
        {
          md: "65, with one empty place",
          verdict: "1 turn",
          right: true,
          why: "Each row starts **one bank further** than the row above. So the 32 numbers of a column are in 32 different banks.",
        },
        {
          md: "72, to have some room",
          verdict: "8 turns",
          right: false,
          why: "Better, but not good. Each row starts 8 banks further, so after 4 rows you're back at the first bank. Eight numbers share each bank.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What is memory coalescing on a GPU, and how do you get it?",
      answer:
        "The memory hands out **sectors** of 32 bytes. The GPU puts the 32 reads of a warp together into as few sectors as it can. That's coalescing.\n\nIf the 32 threads read numbers that lie side by side, that's 128 bytes in 4 sectors, and nothing is wasted. If the numbers are 32 bytes or more apart, it takes 32 sectors for the same 128 bytes.\n\nSo I put the values that are read together **next to each other**: a struct of arrays.\n\nIf I have to read columns, I load a block into **shared memory** first, with rows one place longer, so that a column is spread over all 32 banks.",
      left: "all the kinds of GPU memory in a table, a complete transpose, and memory that CPU and GPU share",
    },
  ],
};
