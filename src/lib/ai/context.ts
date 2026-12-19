import type { LessonContext } from "./prompts";

/** Build the prompt context from a lesson row joined with its module and track. */
export function toLessonContext(l: {
  title: string;
  summary: string;
  objectives: string[];
  contentMd: string | null;
  module: { title: string };
  track: { title: string };
}): LessonContext {
  return {
    trackTitle: l.track.title,
    moduleTitle: l.module.title,
    title: l.title,
    summary: l.summary,
    objectives: l.objectives,
    contentMd: l.contentMd,
  };
}
