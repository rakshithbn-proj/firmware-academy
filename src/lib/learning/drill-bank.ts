// The interview drill bank (content in drill-bank-1.ts and drill-bank-2.ts).
import { drillsPart1 } from "./drill-bank-1";
import { drillsPart2 } from "./drill-bank-2";
import type { Category, Drill } from "./drills";

export const drills: Drill[] = [...drillsPart1, ...drillsPart2];

const bySlug = new Map(drills.map((d) => [d.slug, d]));

export function getDrill(slug: string): Drill | undefined {
  return bySlug.get(slug);
}

export function drillsIn(category: Category): Drill[] {
  return drills.filter((d) => d.category === category);
}
