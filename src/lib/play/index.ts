import { latency } from "./alarm";
import { microarchitecture } from "./bright";
import { barriers } from "./doorbell";
import { memoryModel } from "./flag";
import { memoryCorruption } from "./gain";
import { integerTypes } from "./integer-types";
import { memoryLayout } from "./layout";
import { volatileMmio } from "./mmio";
import { hardfault } from "./note";
import { priorityInversion } from "./priority";
import { debugMethod } from "./pump";
import { raceDebugging } from "./race";
import { lockFree } from "./ring";
import { cacheAware } from "./sharing";
import { profiling } from "./slow";
import { caches } from "./stale";
import { interrupts } from "./storm";
import type { PlayLesson } from "./types";
import { undefinedBehaviour } from "./ub";
import { trustZone } from "./worlds";

export const playLessons: PlayLesson[] = [
  // Week 1
  integerTypes,
  undefinedBehaviour,
  volatileMmio,
  memoryLayout,
  // Week 2
  memoryModel,
  lockFree,
  barriers,
  priorityInversion,
  raceDebugging,
  // Week 3
  microarchitecture,
  caches,
  cacheAware,
  latency,
  interrupts,
  trustZone,
  // Week 4
  debugMethod,
  memoryCorruption,
  hardfault,
  profiling,
];

export function getPlayLesson(slug: string): PlayLesson | null {
  return playLessons.find((l) => l.slug === slug) ?? null;
}

/** Where the plan sends you: the player while a lesson is still to do, the written lesson otherwise. */
export function lessonHref(slug: string, done: boolean): string {
  return !done && getPlayLesson(slug) ? `/lessons/${slug}/play` : `/lessons/${slug}`;
}
