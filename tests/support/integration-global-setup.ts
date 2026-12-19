import { testDatabaseUrl } from "./test-db-url";
import { runMigrations } from "../../src/lib/db/migrate";

export default async function setup() {
  await runMigrations(testDatabaseUrl());
}
