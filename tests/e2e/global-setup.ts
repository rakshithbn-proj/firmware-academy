import "../../scripts/load-env";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { runMigrations } from "../../src/lib/db/migrate";
import { seedCurriculum } from "../../src/lib/db/seed/seed";
import { testCurriculum, testQuizBank } from "../support/planned";
import { resetDatabase } from "../support/reset-db";

export default async function globalSetup() {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST must be set for E2E tests");
  if (!process.env.E2E_PASSWORD) throw new Error("E2E_PASSWORD must be set (dev-setup.sh writes it to .env.local)");
  await runMigrations(url);
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const db = drizzle(sql);
    await resetDatabase(db);
    // Two hand-written lessons are seeded as outlines, so planned-lesson behaviour stays testable.
    await seedCurriculum(db, testCurriculum(), testQuizBank());
  } finally {
    await sql.end();
  }
}
