// "Download my data": shapes database rows into one JSON document the learner can keep. Export only;
// nothing reads this file back. Pure: the reads are in src/lib/db/queries/export.ts.
import type * as s from "../db/schema";

/** Raise when a section is renamed, removed or changes meaning. Added sections and fields keep it. */
export const EXPORT_FORMAT_VERSION = 1;

/** Table → the section of the document that holds its rows. */
export const EXPORTED_TABLES = {
  lesson_progress: "lessonProgress",
  lesson_view: "lessonViews",
  activity_day: "activityDays",
  quiz_attempt: "quizAttempts",
  flashcard: "flashcards",
  chat_thread: "chatThreads",
  chat_message: "chatThreads",
  note: "notes",
  bookmark: "bookmarks",
  exercise_submission: "exerciseSubmissions",
  exercise_draft: "exerciseDrafts",
  design_session: "designSessions",
  interview_simulation: "interviewSimulations",
  drill_attempt: "drillAttempts",
  story: "stories",
  story_practice: "storyPractice",
  study_plan: "studyPlans",
  saved_repo: "savedRepos",
  source_lesson: "sourceLessons",
} as const satisfies Record<string, keyof ExportSections>;

/** Table → why it is left out. A test fails for a table that is in neither list. */
export const EXCLUDED_TABLES = {
  track: "curriculum",
  module: "curriculum",
  lesson: "curriculum text; rows refer to a lesson by slug",
  exercise: "curriculum text; rows refer to an exercise by slug",
  quiz: "curriculum text; the questions of an AI-written quiz are copied into its attempts",
  ai_usage: "operational cost records",
  login_attempt: "security records",
  auth_session: "security records",
  owner_credential: "password and recovery code hashes",
  client_mutation: "offline replay bookkeeping",
  source_file: "cached repository files",
  repo_file: "cached repository index",
} as const;

type Row<T extends { $inferSelect: unknown }> = T["$inferSelect"];
type SlugRow = { id: number; slug: string };

/** What the query layer reads. */
export type ExportRows = {
  lessons: SlugRow[];
  exercises: SlugRow[];
  lessonProgress: Row<typeof s.lessonProgress>[];
  lessonViews: Row<typeof s.lessonViews>[];
  activityDays: Row<typeof s.activityDays>[];
  quizAttempts: {
    attempt: Row<typeof s.quizAttempts>;
    quiz: Pick<Row<typeof s.quizzes>, "lessonId" | "source" | "seedHash" | "questions">;
  }[];
  flashcards: Row<typeof s.flashcards>[];
  chatThreads: Row<typeof s.chatThreads>[];
  chatMessages: Row<typeof s.chatMessages>[];
  notes: Row<typeof s.notes>[];
  bookmarks: Row<typeof s.bookmarks>[];
  exerciseSubmissions: Row<typeof s.exerciseSubmissions>[];
  exerciseDrafts: Row<typeof s.exerciseDrafts>[];
  designSessions: Row<typeof s.designSessions>[];
  interviewSimulations: Row<typeof s.interviewSimulations>[];
  drillAttempts: Row<typeof s.drillAttempts>[];
  stories: Row<typeof s.stories>[];
  storyPractice: Row<typeof s.storyPractice>[];
  studyPlans: Row<typeof s.studyPlans>[];
  savedRepos: Pick<Row<typeof s.savedRepos>, "owner" | "repo" | "sha">[];
  sourceLessons: Row<typeof s.sourceLessons>[];
};

type ExportSections = ReturnType<typeof buildSections>;

/** The downloaded document. Dates are ISO strings once it is serialised. */
export type ExportDocument = { app: "firmware-academy"; formatVersion: number; exportedAt: Date } & ExportSections;

function omit<T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...row };
  for (const k of keys) delete copy[k];
  return copy;
}

/**
 * Rows keep all their columns except serial ids, so a column added later is exported without a change
 * here. Lessons and exercises are named by slug. Stories and simulations have no slug: they keep their
 * id, which only links records inside this file.
 */
function buildSections(rows: ExportRows) {
  const lessonSlugs = new Map(rows.lessons.map((l) => [l.id, l.slug]));
  const exerciseSlugs = new Map(rows.exercises.map((e) => [e.id, e.slug]));
  const lessonSlug = (id: number | null) => (id === null ? null : (lessonSlugs.get(id) ?? null));
  const withLesson = <T extends { lessonId: number | null }>(row: T) => ({ lesson: lessonSlug(row.lessonId), ...omit(row, "lessonId") });
  const withExercise = <T extends { exerciseId: number }>(row: T) => ({
    exercise: exerciseSlugs.get(row.exerciseId) ?? null,
    ...omit(row, "exerciseId"),
  });

  const messages = new Map<number, Omit<Row<typeof s.chatMessages>, "id" | "threadId">[]>();
  for (const m of rows.chatMessages) {
    const list = messages.get(m.threadId) ?? [];
    list.push(omit(m, "id", "threadId"));
    messages.set(m.threadId, list);
  }

  return {
    lessonProgress: rows.lessonProgress.map(withLesson),
    lessonViews: rows.lessonViews.map((r) => withLesson(omit(r, "id"))),
    activityDays: rows.activityDays,
    quizAttempts: rows.quizAttempts.map(({ attempt, quiz }) => ({
      // Quizzes have no slug: the lesson plus the content hash names a hand-written one. An AI-written
      // quiz exists nowhere else, and answers are only indices, so its questions come along.
      quiz: {
        lesson: lessonSlug(quiz.lessonId),
        source: quiz.source,
        seedHash: quiz.seedHash,
        questions: quiz.source === "ai" ? quiz.questions : null,
      },
      ...omit(attempt, "id", "quizId"),
    })),
    flashcards: rows.flashcards.map((r) => withLesson(omit(r, "id"))),
    chatThreads: rows.chatThreads.map((t) => ({ ...withLesson(omit(t, "id")), messages: messages.get(t.id) ?? [] })),
    notes: rows.notes.map((r) => withLesson(omit(r, "id"))),
    bookmarks: rows.bookmarks.map((r) => withLesson(omit(r, "id"))),
    exerciseSubmissions: rows.exerciseSubmissions.map((r) => withExercise(omit(r, "id"))),
    exerciseDrafts: rows.exerciseDrafts.map(withExercise),
    designSessions: rows.designSessions.map((r) => omit(r, "id")),
    interviewSimulations: rows.interviewSimulations,
    drillAttempts: rows.drillAttempts.map((r) => omit(r, "id")),
    stories: rows.stories,
    storyPractice: rows.storyPractice.map((r) => omit(r, "id")),
    studyPlans: rows.studyPlans.map((r) => omit(r, "id")),
    savedRepos: rows.savedRepos.map(({ owner, repo, sha }) => ({ owner, repo, sha })),
    sourceLessons: rows.sourceLessons.map((r) => omit(r, "id")),
  };
}

export function buildExport(rows: ExportRows, now: Date): ExportDocument {
  return { app: "firmware-academy", formatVersion: EXPORT_FORMAT_VERSION, exportedAt: now, ...buildSections(rows) };
}

/** UTC date, like the activity days. */
export function exportFilename(now: Date): string {
  return `firmware-academy-${now.toISOString().slice(0, 10)}.json`;
}
