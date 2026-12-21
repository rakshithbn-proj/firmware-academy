import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

// Reuse one pool across hot reloads in dev.
const globalForDb = globalThis as unknown as { __faSql?: postgres.Sql; __faDb?: Database };

// Inside inTransaction(), db() returns the transaction, so every query function called from the
// callback joins it without taking a transaction parameter.
const txStore = new AsyncLocalStorage<Database>();

export function db(): Database {
  const tx = txStore.getStore();
  if (tx) return tx;
  if (!globalForDb.__faDb) {
    const sql = postgres(env().DATABASE_URL, { max: 5, idle_timeout: 30, prepare: true });
    globalForDb.__faSql = sql;
    globalForDb.__faDb = drizzle(sql, { schema, casing: "snake_case" });
  }
  return globalForDb.__faDb;
}

/**
 * Run fn in one database transaction: it commits if fn resolves and rolls back if it throws. Query
 * functions called inside use the transaction through db(). Nested calls join the outer transaction.
 */
export async function inTransaction<T>(fn: () => Promise<T>): Promise<T> {
  if (txStore.getStore()) return fn();
  return db().transaction((tx) => txStore.run(tx as unknown as Database, fn));
}

/** Close the pool (scripts/tests). */
export async function closeDb() {
  await globalForDb.__faSql?.end({ timeout: 5 });
  globalForDb.__faSql = undefined;
  globalForDb.__faDb = undefined;
}
