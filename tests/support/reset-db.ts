import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function resetDatabase(db: PostgresJsDatabase<any>) {
  await db.execute(sql`
    TRUNCATE track, module, lesson, lesson_progress, activity_day, quiz, quiz_attempt,
             flashcard, chat_thread, chat_message, ai_usage, login_attempt, auth_session, owner_credential, client_mutation,
             note, bookmark, lesson_view, exercise, exercise_submission, exercise_draft,
             design_session, source_file, source_lesson, drill_attempt, interview_simulation, study_plan,
             saved_repo, repo_file, story, story_practice
    RESTART IDENTITY CASCADE
  `);
}
