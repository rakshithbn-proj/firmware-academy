// Entry point bundled to dist/migrate.mjs for the production image (no tsx/devDeps at runtime).
// Applies migrations, then upserts the curriculum. Runs before the server starts.
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { runMigrations } from "../src/lib/db/migrate";
import { seedCurriculum } from "../src/lib/db/seed/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const folder = process.env.MIGRATIONS_DIR ?? path.resolve(process.cwd(), "drizzle");

  // The database container may still be starting.
  for (let attempt = 1; ; attempt++) {
    try {
      await runMigrations(url, folder);
      break;
    } catch (err) {
      if (attempt >= 15) throw err;
      console.log(`[migrate] database not ready (attempt ${attempt}), retrying in 2s`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  console.log("[migrate] migrations applied");

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const r = await seedCurriculum(drizzle(sql));
    console.log(`[migrate] curriculum: ${r.tracks} tracks, ${r.modules} modules, ${r.lessons} lessons, ${r.quizzes} lesson-check quizzes, ${r.exercises} exercises`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error("[migrate] failed:", err);
  process.exit(1);
});
