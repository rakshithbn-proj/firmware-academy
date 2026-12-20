import { armSoc } from "./arm-soc";
import { automotive } from "./automotive";
import { avionics } from "./avionics";
import { debugPerf } from "./debug-perf";
import { engMath } from "./eng-math";
import { embeddedC } from "./embedded-c";
import { embeddedLinux } from "./embedded-linux";
import { gpuSemiconductor } from "./gpu-semiconductor";
import { interviewPrep } from "./interview-prep";
import { realtimeSafetyArchitecture } from "./realtime-safety-architecture";
import type { SeedTrack } from "./types";

export type { SeedLesson, SeedModule, SeedTrack } from "./types";

/**
 * The curriculum: ten tracks, in display order. Slugs are stable identifiers — never rename a slug
 * that has shipped, or progress for that lesson is orphaned. Lessons, modules and tracks may move
 * between parents freely (the seed upserts by slug). Hand-written lesson bodies live in
 * content/lessons/<slug>.md and are attached by withContent() in ../content.ts.
 */
export const curriculumOutline: SeedTrack[] = [
  embeddedC,
  armSoc,
  embeddedLinux,
  gpuSemiconductor,
  debugPerf,
  realtimeSafetyArchitecture,
  engMath,
  automotive,
  avionics,
  interviewPrep,
];
