import { integerTypes } from "./integer-types";
import { memoryLayout } from "./layout";
import { volatileMmio } from "./mmio";
import type { PlayLesson } from "./types";
import { undefinedBehaviour } from "./ub";

export const playLessons: PlayLesson[] = [integerTypes, undefinedBehaviour, volatileMmio, memoryLayout];

export function getPlayLesson(slug: string): PlayLesson | null {
  return playLessons.find((l) => l.slug === slug) ?? null;
}

/** Where the plan sends you: the player while a lesson is still to do, the written lesson otherwise. */
export function lessonHref(slug: string, done: boolean): string {
  return !done && getPlayLesson(slug) ? `/lessons/${slug}/play` : `/lessons/${slug}`;
}
