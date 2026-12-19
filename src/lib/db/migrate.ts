// Applies SQL migrations from ./drizzle. Used by scripts/migrate.ts, tests and the Docker
// migrate service. No `server-only` import: runs outside Next.js.
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

export async function runMigrations(databaseUrl: string, migrationsFolder = path.resolve(process.cwd(), "drizzle")) {
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(sql), { migrationsFolder });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
