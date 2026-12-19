import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ─── Curriculum ──────────────────────────────────────────────────────────────

export const tracks = pgTable("track", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("chip"),
  position: integer("position").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const modules = pgTable(
  "module",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    position: integer("position").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("module_track_idx").on(t.trackId, t.position)],
);

export const contentSource = pgEnum("content_source", ["none", "seed", "ai"]);

export const lessons = pgTable(
  "lesson",
  {
    id: serial("id").primaryKey(),
    moduleId: integer("module_id")
      .notNull()
      .references(() => modules.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    objectives: jsonb("objectives").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    estMinutes: integer("est_minutes").notNull().default(15),
    position: integer("position").notNull(),
    contentMd: text("content_md"),
    contentSource: contentSource("content_source").notNull().default("none"),
    contentGeneratedAt: timestamp("content_generated_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("lesson_module_idx").on(t.moduleId, t.position)],
);

// ─── Progress ────────────────────────────────────────────────────────────────

export const progressStatus = pgEnum("progress_status", ["not_started", "in_progress", "completed"]);

export const lessonProgress = pgTable("lesson_progress", {
  lessonId: integer("lesson_id")
    .primaryKey()
    .references(() => lessons.id, { onDelete: "cascade" }),
  status: progressStatus("status").notNull().default("not_started"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
  updatedAt: updatedAt(),
});

/** One row per calendar day (UTC) with any learning activity. Drives streaks. */
export const activityDays = pgTable("activity_day", {
  day: date("day", { mode: "string" }).primaryKey(),
  xp: integer("xp").notNull().default(0),
  lessonsCompleted: integer("lessons_completed").notNull().default(0),
  cardsReviewed: integer("cards_reviewed").notNull().default(0),
  quizzesTaken: integer("quizzes_taken").notNull().default(0),
});

// ─── Quizzes ─────────────────────────────────────────────────────────────────

export type QuizQuestion = {
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
};

/** seed = hand-written "lesson check" from the curriculum; ai = generated on demand. */
export const quizSource = pgEnum("quiz_source", ["seed", "ai"]);

export const quizzes = pgTable(
  "quiz",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    questions: jsonb("questions").$type<QuizQuestion[]>().notNull(),
    source: quizSource("source").notNull().default("ai"),
    /** Content hash of a seed quiz; a changed hand-written quiz becomes a new row so old attempts stay valid. */
    seedHash: text("seed_hash"),
    createdAt: createdAt(),
  },
  (t) => [index("quiz_lesson_idx").on(t.lessonId)],
);

export const quizAttempts = pgTable(
  "quiz_attempt",
  {
    id: serial("id").primaryKey(),
    quizId: integer("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    answers: jsonb("answers").$type<number[]>().notNull(),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("quiz_attempt_quiz_idx").on(t.quizId)],
);

// ─── Flashcards (SM-2) ───────────────────────────────────────────────────────

export const flashcards = pgTable(
  "flashcard",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    front: text("front").notNull(),
    back: text("back").notNull(),
    ease: real("ease").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    repetitions: integer("repetitions").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull().defaultNow(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    suspended: boolean("suspended").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("flashcard_due_idx").on(t.dueAt), index("flashcard_lesson_idx").on(t.lessonId)],
);

// ─── Tutor chat ──────────────────────────────────────────────────────────────

export const chatThreads = pgTable(
  "chat_thread",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("chat_thread_updated_idx").on(t.updatedAt)],
);

export const chatRole = pgEnum("chat_role", ["user", "assistant"]);

export const chatMessages = pgTable(
  "chat_message",
  {
    id: serial("id").primaryKey(),
    threadId: integer("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    role: chatRole("role").notNull(),
    content: text("content").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("chat_message_thread_idx").on(t.threadId, t.id)],
);

// ─── AI usage / budget ───────────────────────────────────────────────────────

export const aiUsage = pgTable(
  "ai_usage",
  {
    id: serial("id").primaryKey(),
    feature: text("feature").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    cacheReadTokens: integer("cache_read_tokens").notNull().default(0),
    cacheWriteTokens: integer("cache_write_tokens").notNull().default(0),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6, mode: "number" }).notNull().default(0),
    mocked: boolean("mocked").notNull().default(false),
    stopReason: text("stop_reason"),
    createdAt: createdAt(),
  },
  (t) => [index("ai_usage_created_idx").on(t.createdAt)],
);

// ─── Auth ────────────────────────────────────────────────────────────────────

export const loginAttempts = pgTable(
  "login_attempt",
  {
    id: serial("id").primaryKey(),
    ip: text("ip").notNull(),
    success: boolean("success").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("login_attempt_ip_created_idx").on(t.ip, t.createdAt)],
);

