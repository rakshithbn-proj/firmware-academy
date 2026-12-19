import "./load-env";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { seedCurriculum } from "../src/lib/db/seed/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const r = await seedCurriculum(drizzle(sql));
    console.log(`seeded ${r.tracks} tracks, ${r.modules} modules, ${r.lessons} lessons, ${r.quizzes} lesson-check quizzes, ${r.exercises} exercises`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
