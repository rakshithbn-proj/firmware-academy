import type { SeedTrack } from "./types";

export const engMath: SeedTrack = {
  slug: "eng-math",
  title: "Engineering Mathematics and Systems Coding",
  description:
    "Number representation, performance arithmetic, queueing and the data structures that systems coding interviews test.",
  icon: "target",
  modules: [
    {
      slug: "numbers",
      title: "Number Representation",
      summary: "How machines represent numbers, and the errors that follow.",
      lessons: [
        {
          slug: "fixed-and-floating-point",
          title: "Fixed-Point and Floating-Point Arithmetic",
          summary: "Q formats, saturation and rounding, IEEE 754 representation, error and the traps in comparisons.",
          objectives: [
            "Convert between real values and Qm.n formats and multiply with correct rounding and saturation",
            "Explain IEEE 754 layout, subnormals, NaN and rounding",
            "Bound the error of a fixed-point or floating-point computation",
            "Choose fixed-point or floating-point for a given processor and requirement",
          ],
          estMinutes: 24,
        },
      ],
    },
    {
      slug: "performance-math",
      title: "Performance Arithmetic",
      summary: "Back-of-the-envelope reasoning about throughput, latency and queues.",
      lessons: [
        {
          slug: "performance-math",
          title: "Throughput, Latency, Queueing and Complexity",
          summary: "Bandwidth and latency arithmetic, Little's law, utilisation and queueing delay, and algorithmic complexity in practice.",
          objectives: [
            "Do bandwidth, latency and frequency calculations quickly and correctly",
            "Apply Little's law to buffers, queues and outstanding requests",
            "Explain why latency explodes as utilisation approaches 100 %",
            "Compare algorithms by complexity and by constant factors",
          ],
          estMinutes: 22,
        },
      ],
    },
    {
      slug: "systems-coding",
      title: "Systems Coding Interviews",
      summary: "The data structures and patterns that low-level coding rounds use.",
      lessons: [
        {
          slug: "systems-data-structures",
          title: "Data Structures for Systems Code",
          summary: "Intrusive lists, ring buffers, bitmaps, fixed-block pools, hash tables and timer wheels — with complexity and failure modes.",
          objectives: [
            "Implement intrusive linked lists and explain container_of",
            "Implement a fixed-block memory pool and a bitmap allocator",
            "Choose a data structure for a timer or event subsystem",
            "Analyse complexity, memory overhead and worst-case behaviour",
          ],
          estMinutes: 26,
        },
      ],
    },
  ],
};
