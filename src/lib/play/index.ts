import { arinc653 } from "./airspeed";
import { latency } from "./alarm";
import { preemptRt } from "./arm";
import { lowPower } from "./battery";
import { safetyAnalysis } from "./brake";
import { microarchitecture } from "./bright";
import { iommu } from "./camera";
import { arp4754 } from "./check";
import { barriers } from "./doorbell";
import { platformDrivers } from "./fan";
import { gpuSync } from "./fence";
import { designInterviews } from "./field";
import { memoryModel } from "./flag";
import { memoryCorruption } from "./gain";
import { bitManipulation } from "./heat";
import { integerTypes } from "./integer-types";
import { tasksScheduling } from "./jerk";
import { autoland } from "./land";
import { kernelTimers } from "./late";
import { memoryLayout } from "./layout";
import { performanceMath } from "./link";
import { kernelLocking } from "./lock";
import { volatileMmio } from "./mmio";
import { gpuSubmission } from "./mouse";
import { hardfault } from "./note";
import { oopsAnalysis } from "./oops";
import { linuxDma } from "./packet";
import { architectureMethod } from "./pedal";
import { priorityInversion } from "./priority";
import { debugMethod } from "./pump";
import { raceDebugging } from "./race";
import { gpuMemory } from "./red";
import { managedResources } from "./remove";
import { schedulability } from "./report";
import { lockFree } from "./ring";
import { gpuPerformance } from "./roof";
import { cacheAware } from "./sharing";
import { wcet } from "./slot";
import { profiling } from "./slow";
import { caches } from "./stale";
import { interrupts } from "./storm";
import { behavioural } from "./story";
import { fixedFloat } from "./tick";
import { linuxInterrupts } from "./touch";
import type { PlayLesson } from "./types";
import { undefinedBehaviour } from "./ub";
import { bootloaders } from "./update";
import { redundancy } from "./vote";
import { gpuOverview } from "./wake";
import { do178c } from "./warning";
import { gpuSimt } from "./warp";
import { iso26262 } from "./wheel";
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
  // Linux drivers and DMA
  platformDrivers,
  managedResources,
  linuxInterrupts,
  linuxDma,
  iommu,
  kernelLocking,
  oopsAnalysis,
  // GPU
  gpuOverview,
  gpuSimt,
  gpuMemory,
  gpuPerformance,
  gpuSubmission,
  gpuSync,
  // Real-time and WCET
  tasksScheduling,
  schedulability,
  wcet,
  arinc653,
  preemptRt,
  // Safety
  safetyAnalysis,
  iso26262,
  do178c,
  arp4754,
  redundancy,
  // System design
  architectureMethod,
  designInterviews,
  autoland,
  bootloaders,
  lowPower,
  // Data structures and maths
  performanceMath,
  fixedFloat,
  bitManipulation,
  kernelTimers,
  // Week 11
  behavioural,
];

export function getPlayLesson(slug: string): PlayLesson | null {
  return playLessons.find((l) => l.slug === slug) ?? null;
}

/** Where the plan sends you: the player while a lesson is still to do, the written lesson otherwise. */
export function lessonHref(slug: string, done: boolean): string {
  return !done && getPlayLesson(slug) ? `/lessons/${slug}/play` : `/lessons/${slug}`;
}
