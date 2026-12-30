// The 90-day interview plan: pure data and scheduling (no Next/DB imports).
//
// Three phases over 13 weeks (91 days):
//   1. Foundations (weeks 1–4, fixed): the fundamentals every target role probes, starting with a diagnostic.
//   2. Depth (weeks 5–10): six focus blocks, ordered by the learner's role-weighted gaps. The order is
//      provisional until week 5 starts, then frozen so the plan does not shuffle under the learner.
//   3. Simulation (weeks 11–13, fixed): behavioural and staff-level design, mock loops, weakest drills.
import { z } from "zod";
import { drills } from "./drill-bank";
import { LEVELS, type Category } from "./drills";
import type { CategoryReadiness, Role } from "./readiness";

export const PLAN_DAYS = 91;
export const WEEKS = 13;
export const DEPTH_START_WEEK = 5; // 1-based

export type PlanItem =
  | { kind: "lesson"; slug: string }
  | { kind: "exercise"; slug: string }
  | { kind: "drill"; slug: string }
  | { kind: "scenario"; slug: string }
  | { kind: "loop"; count: number }
  | { kind: "weakest"; count: number };

export type Week = {
  key: string;
  title: string;
  phase: 1 | 2 | 3;
  goal: string;
  /** Interview categories this week builds. */
  categories: Category[];
  items: PlanItem[];
};

const L = (slug: string): PlanItem => ({ kind: "lesson", slug });
const X = (slug: string): PlanItem => ({ kind: "exercise", slug });
const D = (slug: string): PlanItem => ({ kind: "drill", slug });
const S = (slug: string): PlanItem => ({ kind: "scenario", slug });

export const FOUNDATION_WEEKS: Week[] = [
  {
    key: "c-under-scrutiny",
    title: "Diagnostic, and C under scrutiny",
    phase: 1,
    goal: "Take the diagnostic drills, then make integer promotion, undefined behaviour and MMIO rules automatic.",
    categories: ["coding"],
    items: [
      L("integer-types-and-promotion"),
      L("ub-aliasing-lifetime"),
      L("volatile-and-mmio"),
      L("pointers-and-memory-layout"),
      X("field-insert-extract"),
      X("endian-serialization"),
      D("register-field-macros"),
      D("integer-promotion-review"),
    ],
  },
  {
    key: "memory-model",
    title: "Memory model and concurrency",
    phase: 1,
    goal: "Explain and write correct release/acquire code, lock-free SPSC queues, and avoid priority inversion.",
    categories: ["multithreading"],
    items: [
      L("memory-model-and-atomics"),
      L("lock-free-programming"),
      L("coherence-and-barriers"),
      L("priority-inversion"),
      L("concurrency-bug-debugging"),
      X("spsc-ring-indices"),
      X("nested-critical-sections"),
      D("flag-handoff-ordering"),
      D("priority-inversion-explain"),
      D("spsc-ring-buffer"),
    ],
  },
  {
    key: "microarchitecture",
    title: "Microarchitecture, caches and interrupts",
    phase: 1,
    goal: "Reason about pipelines, caches, DMA coherence and worst-case interrupt latency with numbers.",
    categories: ["architecture"],
    items: [
      L("cpu-microarchitecture"),
      L("caches-and-coherency"),
      L("cache-aware-programming"),
      L("interrupt-latency"),
      L("nvic-and-isrs"),
      L("exception-levels-and-trustzone"),
      X("priority-grouping"),
      D("dma-cache-maintenance"),
      D("interrupt-latency-budget"),
    ],
  },
  {
    key: "debug-method",
    title: "Debugging method",
    phase: 1,
    goal: "Have a repeatable method and the tools for corruption, faults and intermittent failures; first mock loop.",
    categories: ["debugging", "memory-debugging"],
    items: [
      L("debugging-methodology"),
      L("memory-corruption-debugging"),
      L("hardfault-analysis"),
      L("performance-profiling"),
      D("corrupted-global"),
      D("rtos-stack-overflow"),
      D("intermittent-boot"),
      { kind: "loop", count: 1 },
    ],
  },
];

export const DEPTH_BLOCKS: Week[] = [
  {
    key: "linux-drivers",
    title: "Linux drivers and DMA",
    phase: 2,
    goal: "Write and defend probe, interrupt and DMA ring code; read an oops to the line.",
    categories: ["linux-drivers", "memory-debugging"],
    items: [
      L("platform-drivers"),
      L("devm-managed-resources"),
      L("linux-interrupt-handling"),
      L("linux-dma-api"),
      L("iommu-and-dma-remapping"),
      L("kernel-locking"),
      L("oops-analysis"),
      X("ring-desc-reclaim"),
      D("platform-probe"),
      D("threaded-irq-i2c"),
      D("rx-ring-driver"),
      D("dma-use-after-free"),
      D("kernel-oops-null"),
    ],
  },
  {
    key: "gpu",
    title: "GPU architecture and performance",
    phase: 2,
    goal: "Quantify coalescing, occupancy and roofline limits; design submission, fences and hang recovery.",
    categories: ["gpu"],
    items: [
      L("gpu-architecture-overview"),
      L("gpu-simt-and-occupancy"),
      L("gpu-memory-hierarchy"),
      L("gpu-performance-analysis"),
      L("gpu-command-submission"),
      L("gpu-sync-and-recovery"),
      X("gpu-occupancy"),
      D("gpu-coalescing"),
      D("gpu-occupancy-calc"),
      D("gpu-hang-recovery"),
      S("gpu-firmware-scheduler"),
    ],
  },
  {
    key: "real-time",
    title: "Real-time scheduling and WCET",
    phase: 2,
    goal: "Do response-time analysis with blocking by hand and argue multicore interference.",
    categories: ["rt-scheduling"],
    items: [
      L("tasks-and-scheduling"),
      L("rt-schedulability-analysis"),
      L("deterministic-scheduling-wcet"),
      L("arinc-653-partitioning"),
      L("preempt-rt-latency"),
      X("response-time-analysis"),
      X("tick-timeouts"),
      D("rm-response-time"),
      D("blocking-ceiling"),
      D("multicore-interference"),
    ],
  },
  {
    key: "safety",
    title: "Safety engineering",
    phase: 2,
    goal: "Review FMEAs, assign DALs and challenge ASIL decompositions like a safety assessor.",
    categories: ["safety-review"],
    items: [
      L("safety-analysis"),
      L("iso-26262-fundamentals"),
      L("do-178c"),
      L("arp4754a-arp4761"),
      L("redundancy-and-voting"),
      D("fmea-review"),
      D("dal-assignment"),
      D("asil-decomposition"),
    ],
  },
  {
    key: "system-design",
    title: "System architecture and design",
    phase: 2,
    goal: "Run a design interview from requirements to failure modes with quantified budgets.",
    categories: ["system-design"],
    items: [
      L("system-architecture-method"),
      L("embedded-system-design-interviews"),
      L("autoland-architecture"),
      L("bootloaders-and-ota"),
      L("low-power-design"),
      D("battery-logger"),
      D("ota-update-design"),
      D("fbw-computer-architecture"),
      S("emergency-autoland"),
      S("adas-perception-ecu"),
      S("ev-battery-management"),
    ],
  },
  {
    key: "dsa-maths",
    title: "Data structures, maths and fixed point",
    phase: 2,
    goal: "Choose and implement allocator, timer and bitmap structures; do performance and fixed-point arithmetic fluently.",
    categories: ["dsa", "coding"],
    items: [
      L("performance-math"),
      L("fixed-and-floating-point"),
      L("bit-manipulation"),
      L("kernel-timers-and-workqueues"),
      X("q15-math"),
      X("power-of-two-and-popcount"),
      X("crc8-frame-check"),
      D("fixed-block-pool"),
      D("timer-management"),
      D("bitmap-allocator"),
      D("fixed-point-pi"),
    ],
  },
];

export const SIMULATION_WEEKS: Week[] = [
  {
    key: "staff-and-behavioural",
    title: "Staff-level design and behavioural",
    phase: 3,
    goal: "Prepare six real stories and practise staff-level design under time pressure.",
    categories: ["behavioural", "system-design"],
    items: [
      L("senior-behavioural-interviews"),
      D("hardest-bug-story"),
      D("safety-disagreement"),
      D("influence-without-authority"),
      S("flight-management-system"),
      S("robot-autonomy-compute"),
    ],
  },
  {
    key: "loops-and-weakest",
    title: "Mock loops and weakest areas",
    phase: 3,
    goal: "Two full loops, then retake your weakest drills after restudying their lessons.",
    categories: [],
    items: [{ kind: "loop", count: 2 }, { kind: "weakest", count: 3 }, D("perf-regression"), D("lock-free-queue-review")],
  },
  {
    key: "final",
    title: "Final loops and maintenance",
    phase: 3,
    goal: "Two more loops at interview pace; set up a maintenance routine for the interview period.",
    categories: [],
    items: [{ kind: "loop", count: 2 }, { kind: "weakest", count: 3 }, D("exception-levels-boot")],
  },
];

/** Depth blocks ordered by role-weighted gap (largest first); ties keep the default order. */
export function orderDepth(role: Role, cats: CategoryReadiness[]): string[] {
  const score = new Map(cats.map((c) => [c.category, c.score]));
  const gap = (w: Week) =>
    w.categories.reduce((s, c) => s + role.weights[c] * (100 - (score.get(c) ?? 0)), 0) / Math.max(1, w.categories.length);
  return DEPTH_BLOCKS.map((w, i) => ({ w, i, g: gap(w) }))
    .sort((a, b) => b.g - a.g || a.i - b.i)
    .map((x) => x.w.key);
}

/** The 13 weeks, with the depth blocks in the given order (unknown keys ignored, missing ones appended). */
export function schedule(depthOrder: string[] | null): Week[] {
  const byKey = new Map(DEPTH_BLOCKS.map((w) => [w.key, w]));
  const ordered = (depthOrder ?? []).flatMap((k) => (byKey.has(k) ? [byKey.get(k)!] : []));
  for (const w of DEPTH_BLOCKS) if (!ordered.includes(w)) ordered.push(w);
  return [...FOUNDATION_WEEKS, ...ordered, ...SIMULATION_WEEKS];
}

/** 1-based plan day (may exceed PLAN_DAYS; 1 on the start day). Dates are ISO yyyy-mm-dd, from isoDay(). */
export function planDay(startedOn: string, today: string): number {
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startedOn}T00:00:00Z`);
  return Math.floor(ms / 86_400_000) + 1;
}

/** 1-based week, clamped to 1..WEEKS. */
export function weekOf(day: number): number {
  return Math.min(WEEKS, Math.max(1, Math.ceil(day / 7)));
}

/** Diagnostic: one timed drill in each of the role's six most-weighted categories, preferring intermediate. */
export function diagnosticDrills(role: Role): string[] {
  const cats = (Object.keys(role.weights) as Category[])
    .filter((c) => role.weights[c] > 0 && c !== "behavioural")
    .sort((a, b) => role.weights[b] - role.weights[a])
    .slice(0, 6);
  const pref = ["intermediate", "advanced", "foundation", "senior", "staff"];
  return cats.flatMap((c) => {
    const inCat = drills
      .filter((d) => d.category === c)
      .sort((a, b) => pref.indexOf(a.level) - pref.indexOf(b.level) || LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
    return inCat.length ? [inCat[0].slug] : [];
  });
}

export type RoutineBlock = { when: string; minutes: string; device: "phone" | "desk"; what: string };

/** The default weekly rhythm; the plan page shows it and the docs explain it. */
export const ROUTINE: RoutineBlock[] = [
  { when: "Every day", minutes: "5", device: "phone", what: "Review due flashcards (spaced repetition decides what comes back)." },
  {
    when: "Every day",
    minutes: "5–10",
    device: "phone",
    what: "One lesson check from this week, rating your confidence honestly on each answer.",
  },
  {
    when: "Every day",
    minutes: "2–5",
    device: "phone",
    what: "Re-read one drill's follow-ups and pitfalls, or a 5-minute Studio lightning sketch.",
  },
  {
    when: "Mon–Thu evenings",
    minutes: "60–90",
    device: "desk",
    what: "One lesson in depth, its coding exercise, then one timed drill from this week.",
  },
  { when: "Saturday", minutes: "90–120", device: "desk", what: "A mock loop (from week 4) or a 45-minute Studio session, then score it." },
  {
    when: "Sunday",
    minutes: "30",
    device: "desk",
    what: "Review the readiness page: retake any drill under 70 % whose lesson you have restudied; rest otherwise.",
  },
];

// ─── Daily plan (PW-14) ──────────────────────────────────────────────────────
//
// "Today" is drawn from the 90-day plan within a daily time budget:
//   1. due flashcards first (capped at a third of the budget, at least 5 minutes);
//   2. unfinished items from earlier weeks (oldest first): after missed days these come first;
//   3. this week's remaining items, spread over the days left in the week, so missing a day raises
//      the per-day share instead of silently pushing work past the week.
// Items are added greedily in that order while they fit; nothing is added that would exceed the budget.

export const DAILY_BUDGET_OPTIONS = [15, 30, 45, 60, 90, 120] as const;
export type DailyBudget = (typeof DAILY_BUDGET_OPTIONS)[number];
export const DEFAULT_DAILY_MINUTES: DailyBudget = 45;
/** Seconds per due card, from the review screen's typical pace (about four cards a minute). */
export const CARD_SECONDS = 15;

/** Estimated minutes for one sitting of a plan item (a loop item is one loop per day). */
export function itemMinutes(item: PlanItem): number {
  switch (item.kind) {
    case "lesson":
    case "exercise":
      return 30;
    case "drill":
      return 20;
    case "scenario":
      return 45;
    case "loop":
      return 60;
    case "weakest":
      return Math.min(60, 20 * item.count);
  }
}

export type TodayEntry<T> = { item: T; minutes: number; week: number; overdue: boolean };

export type TodayPlan<T> = {
  budget: number;
  cards: { count: number; minutes: number } | null;
  entries: TodayEntry<T>[];
  totalMinutes: number;
  /** Unfinished items from weeks before the current one. */
  behind: number;
  /** Unfinished items in the current week, and the days left in it (including today). */
  remainingThisWeek: number;
  daysLeftInWeek: number;
  /** The first candidate that did not fit today's budget, if any. */
  next: TodayEntry<T> | null;
};

export function todayPlan<T extends PlanItem & { done: boolean }>(input: {
  weeks: { number: number; items: T[] }[];
  day: number;
  dueCards: number;
  budgetMinutes: number;
}): TodayPlan<T> {
  const budget = Math.max(0, Math.floor(input.budgetMinutes));
  const day = Math.min(PLAN_DAYS, Math.max(1, input.day));
  const week = weekOf(day);
  const daysLeftInWeek = Math.min(7, Math.max(1, 7 * week - day + 1));

  let cards: TodayPlan<T>["cards"] = null;
  let left = budget;
  if (input.dueCards > 0 && budget > 0) {
    const cap = Math.min(budget, Math.max(5, Math.round(budget / 3)));
    const minutes = Math.min(cap, Math.ceil((input.dueCards * CARD_SECONDS) / 60));
    const count = Math.min(input.dueCards, Math.floor((minutes * 60) / CARD_SECONDS));
    cards = { count, minutes };
    left -= minutes;
  }

  const pending = (w: { number: number; items: T[] }) =>
    w.items.filter((it) => !it.done).map((item) => ({ item, minutes: itemMinutes(item), week: w.number, overdue: w.number < week }));
  const overdue = input.weeks.filter((w) => w.number < week).flatMap(pending);
  const current = input.weeks.filter((w) => w.number === week).flatMap(pending);
  const share = Math.ceil(current.length / daysLeftInWeek);
  const candidates = [...overdue, ...current.slice(0, share)];

  const entries: TodayEntry<T>[] = [];
  let next: TodayEntry<T> | null = null;
  for (const c of candidates) {
    if (c.minutes <= left) {
      entries.push(c);
      left -= c.minutes;
    } else next ??= c;
  }
  return {
    budget,
    cards,
    entries,
    totalMinutes: budget - left,
    behind: overdue.length,
    remainingThisWeek: current.length,
    daysLeftInWeek,
    next,
  };
}

/** Hours a week a daily budget adds up to, to one decimal (the profile shows both). */
export function weeklyHours(dailyMinutes: number): number {
  return Math.round((dailyMinutes * 7) / 6) / 10;
}

/** A form value (string) parsed to one of the allowed daily budgets. */
export const dailyBudgetSchema = z.coerce.number().pipe(z.literal([...DAILY_BUDGET_OPTIONS]));
