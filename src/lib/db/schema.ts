import { sql } from "drizzle-orm";
import type { DrillTestResult } from "../learning/drills";
import type { CompetencyId } from "../learning/stories";
import {
  boolean,
  uniqueIndex,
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
  /** Exact resume: reading position (0–1) and the last heading passed. */
  scrollPct: real("scroll_pct").notNull().default(0),
  anchor: text("anchor"),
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
    /** Per question: 0 guess, 1 unsure, 2 sure, −1 not given (null for attempts made before confidence existed). */
    confidence: jsonb("confidence").$type<number[]>(),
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
    /** Pinned source excerpt the thread is about (PW-18): owner, repo, sha, path, line range. */
    source: jsonb("source").$type<ThreadSourceRecord>(),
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

/**
 * Server-side sessions (PW-16). The cookie's JWT carries the row id (`jti`); a session is valid only
 * while its row exists, is not revoked and has not expired, so sign-out really ends it.
 */
export const authSessions = pgTable(
  "auth_session",
  {
    id: text("id").primaryKey(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("auth_session_expires_idx").on(t.expiresAt)],
);

/**
 * One row (id 1) once a recovery code exists. `passwordHash` replaces APP_PASSWORD_HASH after a reset. The row
 * counts only while `envHash` equals the current APP_PASSWORD_HASH (ADR-056).
 */
export const ownerCredential = pgTable("owner_credential", {
  id: integer("id").primaryKey(),
  passwordHash: text("password_hash"),
  recoveryHash: text("recovery_hash"),
  envHash: text("env_hash").notNull(),
});

/**
 * Changes made offline are replayed from the device's outbox with a client-generated id. Recording the
 * id in the same transaction as the change makes a replay after a lost response a no-op (ADR-033).
 */
export const clientMutations = pgTable(
  "client_mutation",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("client_mutation_applied_idx").on(t.appliedAt)],
);


// ─── Library: notes, bookmarks, history ─────────────────────────────────────

export const notes = pgTable(
  "note",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("note_lesson_idx").on(t.lessonId)],
);

export const bookmarks = pgTable(
  "bookmark",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    /** Heading id inside the lesson, or "" for the lesson itself. */
    anchor: text("anchor").notNull().default(""),
    label: text("label").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("bookmark_lesson_anchor_uq").on(t.lessonId, t.anchor)],
);

/** Learning history: one row per lesson visit (consecutive repeat visits are collapsed). */
export const lessonViews = pgTable(
  "lesson_view",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lesson_view_viewed_idx").on(t.viewedAt)],
);

// ─── Coding exercises ────────────────────────────────────────────────────────

export const exercises = pgTable(
  "exercise",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    lessonId: integer("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    difficulty: text("difficulty").notNull().default("core"),
    language: text("language").$type<"c" | "cpp">().notNull().default("c"),
    promptMd: text("prompt_md").notNull(),
    starter: text("starter").notNull(),
    tests: text("tests").notNull(),
    solution: text("solution").notNull(),
    hints: jsonb("hints").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    position: integer("position").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [index("exercise_lesson_idx").on(t.lessonId)],
);

export const submissionStatus = pgEnum("submission_status", ["passed", "failed", "compile_error", "runtime_error", "timeout"]);

export const exerciseSubmissions = pgTable(
  "exercise_submission",
  {
    id: serial("id").primaryKey(),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    status: submissionStatus("status").notNull(),
    passed: integer("passed").notNull().default(0),
    total: integer("total").notNull().default(0),
    output: text("output").notNull().default(""),
    /** AI code review of this submission (PW-21). */
    aiReview: jsonb("ai_review"),
    createdAt: createdAt(),
  },
  (t) => [index("exercise_submission_ex_idx").on(t.exerciseId, t.createdAt)],
);

/** Autosaved editor contents per exercise. */
export const exerciseDrafts = pgTable("exercise_draft", {
  exerciseId: integer("exercise_id")
    .primaryKey()
    .references(() => exercises.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  updatedAt: updatedAt(),
});

// ─── System Design Studio ────────────────────────────────────────────────────

export const designSessionStatus = pgEnum("design_session_status", ["in_progress", "submitted"]);

export const designSessions = pgTable(
  "design_session",
  {
    id: serial("id").primaryKey(),
    scenarioSlug: text("scenario_slug").notNull(),
    durationMin: integer("duration_min").notNull(),
    status: designSessionStatus("status").notNull().default("in_progress"),
    /** Section id → the learner's text. */
    answers: jsonb("answers").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
    /** Architecture diagram as text (src/lib/learning/diagram.ts). */
    diagram: text("diagram").notNull().default(""),
    /** Rubric item id → self-assessed score (0–2). */
    selfScores: jsonb("self_scores").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
    aiFeedback: text("ai_feedback"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    updatedAt: updatedAt(),
  },
  (t) => [index("design_session_started_idx").on(t.startedAt)],
);

// ─── Interview readiness drills ──────────────────────────────────────────────

export const drillMode = pgEnum("drill_mode", ["timed", "untimed", "study"]);
export const drillStatus = pgEnum("drill_status", ["answering", "follow_ups", "review"]);

/** A mock interview loop: several drills taken back to back for one target role. */
export const interviewSimulations = pgTable("interview_simulation", {
  id: serial("id").primaryKey(),
  role: text("role").notNull(),
  drillSlugs: jsonb("drill_slugs").$type<string[]>().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
});

export const drillAttempts = pgTable(
  "drill_attempt",
  {
    id: serial("id").primaryKey(),
    /** Slug in src/lib/learning/drill-bank (drills live in code, like design scenarios). */
    drillSlug: text("drill_slug").notNull(),
    mode: drillMode("mode").notNull(),
    status: drillStatus("status").notNull().default("answering"),
    simulationId: integer("simulation_id").references(() => interviewSimulations.id, { onDelete: "set null" }),
    /** Follow-ups drawn for this attempt (hidden until the main answer is submitted). */
    followUpIds: jsonb("follow_up_ids").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    answer: text("answer").notNull().default(""),
    /** Submitted code of a runnable drill (PW-30) and what the runner reported for it (null: it never ran). */
    code: text("code").notNull().default(""),
    testResult: jsonb("test_result").$type<DrillTestResult>(),
    followUpAnswers: jsonb("follow_up_answers").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
    /** Given before the reveal: 0 guess, 1 unsure, 2 sure. */
    confidence: integer("confidence"),
    /** Rubric item id → 0–2. */
    selfScores: jsonb("self_scores").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
    /** Follow-up id → 0–2. */
    followUpScores: jsonb("follow_up_scores").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
    /** Combined 0–1, frozen once every item is rated (so later rubric edits do not rewrite history). */
    score: real("score"),
    /** AI rubric feedback (PW-21): suggestions shown beside the self-scores, never the official score. */
    aiFeedback: jsonb("ai_feedback"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    updatedAt: updatedAt(),
  },
  (t) => [index("drill_attempt_slug_idx").on(t.drillSlug), index("drill_attempt_started_idx").on(t.startedAt), index("drill_attempt_sim_idx").on(t.simulationId)],
);

export const storyScope = pgEnum("story_scope", ["component", "team", "cross-team"]);

/** The learner's own behavioural-interview stories (PW-31). Never sent to the AI (ADR-048). */
export const stories = pgTable("story", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().default(""),
  scope: storyScope("scope").notNull().default("component"),
  /** Competency ids from src/lib/learning/stories.ts. */
  competencies: jsonb("competencies").$type<CompetencyId[]>().notNull().default(sql`'[]'::jsonb`),
  situation: text("situation").notNull().default(""),
  task: text("task").notNull().default(""),
  action: text("action").notNull().default(""),
  result: text("result").notNull().default(""),
  learning: text("learning").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** One rehearsal of a behavioural question, rated by the learner on six criteria (0–2 each). */
export const storyPractice = pgTable("story_practice", {
  id: serial("id").primaryKey(),
  questionId: text("question_id").notNull(),
  storyId: integer("story_id").references(() => stories.id, { onDelete: "set null" }),
  seconds: integer("seconds").notNull(),
  scores: jsonb("scores").$type<Record<string, number>>().notNull(),
  points: integer("points").notNull(),
  createdAt: createdAt(),
});

/** The learner's 90-day plan (the newest row is the active one). */
export const studyPlans = pgTable("study_plan", {
  id: serial("id").primaryKey(),
  role: text("role").notNull(),
  /** ISO date (UTC) of day 1. */
  startedOn: date("started_on", { mode: "string" }).notNull(),
  /** Depth-block order, frozen when week 5 starts (null until then). */
  depthOrder: jsonb("depth_order").$type<string[]>(),
  /** Daily time budget in minutes for the "Today" list (PW-14). */
  dailyMinutes: integer("daily_minutes").notNull().default(45),
  createdAt: createdAt(),
});

// ─── Source explorer ─────────────────────────────────────────────────────────

/** Files fetched from GitHub, pinned to a commit SHA (immutable, so safe to cache forever). */
export const sourceFiles = pgTable(
  "source_file",
  {
    id: serial("id").primaryKey(),
    owner: text("owner").notNull(),
    repo: text("repo").notNull(),
    sha: text("sha").notNull(),
    path: text("path").notNull(),
    content: text("content").notNull(),
    size: integer("size").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("source_file_uq").on(t.owner, t.repo, t.sha, t.path)],
);

/** A repository the learner saved, indexed at one pinned commit (PW-22). One row per owner/repo. */
export const savedRepos = pgTable(
  "saved_repo",
  {
    id: serial("id").primaryKey(),
    owner: text("owner").notNull(),
    repo: text("repo").notNull(),
    sha: text("sha").notNull(),
    ref: text("ref").notNull(),
    description: text("description"),
    readmePath: text("readme_path"),
    /** Opening prose of the README, extracted without AI. */
    readmeExcerpt: text("readme_excerpt"),
    fileCount: integer("file_count").notNull().default(0),
    /** True when GitHub truncated the tree or the index hit MAX_INDEX_FILES. */
    truncated: boolean("truncated").notNull().default(false),
    indexedAt: timestamp("indexed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("saved_repo_uq").on(t.owner, t.repo)],
);

/** File paths of a saved repository at its pinned commit (PW-22). */
export const repoFiles = pgTable(
  "repo_file",
  {
    id: serial("id").primaryKey(),
    repoId: integer("repo_id")
      .notNull()
      .references(() => savedRepos.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    size: integer("size").notNull().default(0),
  },
  (t) => [uniqueIndex("repo_file_uq").on(t.repoId, t.path)],
);

export type SourceCitation = { path: string; startLine: number; endLine: number; note?: string };
export type ThreadSourceRecord = { owner: string; repo: string; sha: string; path: string; startLine: number; endLine: number };

/** A lesson written from real source code; every citation points at lines of a pinned file. */
export const sourceLessons = pgTable("source_lesson", {
  id: serial("id").primaryKey(),
  owner: text("owner").notNull(),
  repo: text("repo").notNull(),
  sha: text("sha").notNull(),
  path: text("path").notNull(),
  startLine: integer("start_line").notNull(),
  endLine: integer("end_line").notNull(),
  /** Further excerpts from the same commit, for a lesson over several files (PW-22). */
  moreExcerpts: jsonb("more_excerpts")
    .$type<{ path: string; startLine: number; endLine: number }[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  title: text("title").notNull(),
  bodyMd: text("body_md").notNull(),
  citations: jsonb("citations").$type<SourceCitation[]>().notNull().default(sql`'[]'::jsonb`),
  /** "ai" when the explanation was generated, "manual" when written by the learner. */
  origin: text("origin").notNull().default("manual"),
  createdAt: createdAt(),
});
