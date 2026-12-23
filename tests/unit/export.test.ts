import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { buildExport, EXCLUDED_TABLES, EXPORT_FORMAT_VERSION, EXPORTED_TABLES, exportFilename, type ExportRows } from "@/lib/learning/export";

const at = new Date("2026-03-04T23:30:00Z");
const empty: ExportRows = {
  lessons: [{ id: 71, slug: "uart-basics" }],
  exercises: [{ id: 81, slug: "ring-buffer" }],
  lessonProgress: [],
  lessonViews: [],
  activityDays: [],
  quizAttempts: [],
  flashcards: [],
  chatThreads: [],
  chatMessages: [],
  notes: [],
  bookmarks: [],
  exerciseSubmissions: [],
  exerciseDrafts: [],
  designSessions: [],
  interviewSimulations: [],
  drillAttempts: [],
  stories: [],
  storyPractice: [],
  studyPlans: [],
  savedRepos: [],
  sourceLessons: [],
};

describe("table coverage", () => {
  const tables = Object.values(schema).flatMap((v) => (is(v, PgTable) ? [getTableName(v)] : []));

  it("lists every table of the schema as exported or deliberately excluded, never both", () => {
    // A new table fails here: export it (EXPORTED_TABLES + the query) or say why not (EXCLUDED_TABLES).
    expect([...Object.keys(EXPORTED_TABLES), ...Object.keys(EXCLUDED_TABLES)].sort()).toEqual([...tables].sort());
  });

  it("has a section for every exported table, and no unlisted section", () => {
    const { app, formatVersion, exportedAt, ...sections } = buildExport(empty, at);
    expect({ app, formatVersion, exportedAt }).toEqual({ app: "firmware-academy", formatVersion: EXPORT_FORMAT_VERSION, exportedAt: at });
    expect(Object.keys(sections).sort()).toEqual([...new Set(Object.values(EXPORTED_TABLES))].sort());
  });
});

describe("buildExport", () => {
  it("names lessons and exercises by slug and drops their serial ids", () => {
    const doc = buildExport(
      {
        ...empty,
        notes: [
          { id: 1, lessonId: 71, body: "on a lesson", createdAt: at, updatedAt: at },
          { id: 2, lessonId: null, body: "general", createdAt: at, updatedAt: at },
        ],
        exerciseDrafts: [{ exerciseId: 81, code: "int x;", updatedAt: at }],
      },
      at,
    );
    expect(doc.notes).toEqual([
      { lesson: "uart-basics", body: "on a lesson", createdAt: at, updatedAt: at },
      { lesson: null, body: "general", createdAt: at, updatedAt: at },
    ]);
    expect(doc.exerciseDrafts).toEqual([{ exercise: "ring-buffer", code: "int x;", updatedAt: at }]);
  });

  it("nests messages in their own thread, in order", () => {
    const thread = { lessonId: null, source: null, createdAt: at, updatedAt: at };
    const message = { role: "user" as const, createdAt: at };
    const doc = buildExport(
      {
        ...empty,
        chatThreads: [
          { ...thread, id: 1, title: "A" },
          { ...thread, id: 2, title: "B" },
          { ...thread, id: 3, title: "C" },
        ],
        chatMessages: [
          { ...message, id: 1, threadId: 2, content: "b1" },
          { ...message, id: 2, threadId: 1, content: "a1" },
          { ...message, id: 3, threadId: 2, content: "b2" },
        ],
      },
      at,
    );
    expect(doc.chatThreads.map((t) => [t.title, t.messages.map((m) => m.content)])).toEqual([
      ["A", ["a1"]],
      ["B", ["b1", "b2"]],
      ["C", []],
    ]);
    expect(doc.chatThreads[0].messages[0]).toEqual({ role: "user", content: "a1", createdAt: at });
  });

  it("includes the questions of an AI-written quiz but not those of a hand-written one", () => {
    const attempt = { id: 5, quizId: 9, answers: [0], confidence: [2], score: 1, total: 1, createdAt: at };
    const questions = [{ question: "Q", choices: ["a", "b"], answerIndex: 0, explanation: "E" }];
    const doc = buildExport(
      {
        ...empty,
        quizAttempts: [
          { attempt, quiz: { lessonId: 71, source: "seed", seedHash: "abc", questions } },
          { attempt, quiz: { lessonId: 71, source: "ai", seedHash: null, questions } },
        ],
      },
      at,
    );
    const rest = { answers: [0], confidence: [2], score: 1, total: 1, createdAt: at };
    expect(doc.quizAttempts).toEqual([
      { quiz: { lesson: "uart-basics", source: "seed", seedHash: "abc", questions: null }, ...rest },
      { quiz: { lesson: "uart-basics", source: "ai", seedHash: null, questions }, ...rest },
    ]);
  });

  it("keeps the ids that link practice to stories, and only owner/repo/sha of a saved repository", () => {
    const story = {
      id: 3,
      title: "Cold start",
      scope: "team" as const,
      competencies: [],
      situation: "",
      task: "",
      action: "",
      result: "",
      learning: "",
      createdAt: at,
      updatedAt: at,
    };
    const repo = { owner: "acme", repo: "firmware", sha: "0".repeat(40) };
    const doc = buildExport(
      {
        ...empty,
        stories: [story],
        storyPractice: [{ id: 8, questionId: "failure.1", storyId: 3, seconds: 9, scores: {}, points: 0, createdAt: at }],
        savedRepos: [Object.assign({ readmeExcerpt: "cached" }, repo)],
      },
      at,
    );
    expect(doc.storyPractice[0].storyId).toBe(doc.stories[0].id);
    expect(doc.storyPractice[0]).not.toHaveProperty("id");
    expect(doc.savedRepos).toEqual([repo]);
  });
});

it("names the file by UTC date", () => {
  expect(exportFilename(at)).toBe("firmware-academy-2026-03-04.json");
});
