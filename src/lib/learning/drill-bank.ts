// The interview drill bank (content in drill-bank-1.ts to drill-bank-5.ts).
import { drillsPart1 } from "./drill-bank-1";
import { drillsPart2 } from "./drill-bank-2";
import { drillsPart3 } from "./drill-bank-3";
import { drillsPart4 } from "./drill-bank-4";
import { drillsPart5 } from "./drill-bank-5";
import type { Category, Drill } from "./drills";

export const drills: Drill[] = [...drillsPart1, ...drillsPart2, ...drillsPart3, ...drillsPart4, ...drillsPart5];

const bySlug = new Map(drills.map((d) => [d.slug, d]));

export function getDrill(slug: string): Drill | undefined {
  return bySlug.get(slug);
}

export function drillsIn(category: Category): Drill[] {
  return drills.filter((d) => d.category === category);
}

/** Drills that list this lesson as teaching their material, in bank order. */
export function drillsForLesson(lessonSlug: string): Drill[] {
  return drills.filter((d) => d.lessons.includes(lessonSlug));
}
