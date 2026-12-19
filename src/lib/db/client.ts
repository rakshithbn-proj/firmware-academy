import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

// Reuse one pool across hot reloads in dev.
const globalForDb = globalThis as unknown as { __faSql?: postgres.Sql; __faDb?: Database };

export function db(): Database {
  if (!globalForDb.__faDb) {
    const sql = postgres(env().DATABASE_URL, { max: 5, idle_timeout: 30, prepare: true });
    globalForDb.__faSql = sql;
    globalForDb.__faDb = drizzle(sql, { schema, casing: "snake_case" });
  }
  return globalForDb.__faDb;
}

/** Close the pool (scripts/tests). */
export async function closeDb() {
  await globalForDb.__faSql?.end({ timeout: 5 });
  globalForDb.__faSql = undefined;
  globalForDb.__faDb = undefined;
}
