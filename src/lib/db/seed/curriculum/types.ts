export type SeedLesson = {
  slug: string;
  title: string;
  summary: string;
  objectives: string[];
  estMinutes?: number;
  /** Hand-written body. Normally filled from content/lessons/<slug>.md by withContent(). */
  contentMd?: string;
};
export type SeedModule = {
  slug: string;
  title: string;
  summary: string;
  lessons: SeedLesson[];
};
export type SeedTrack = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  modules: SeedModule[];
};
