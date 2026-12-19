import { closeDb, db } from "@/lib/db/client";
import { seedCurriculum } from "@/lib/db/seed/seed";
import { resetDatabase } from "./reset-db";

/** Truncate everything and re-seed the curriculum. Call in beforeEach. */
export async function freshDb() {
  await resetDatabase(db());
  await seedCurriculum(db());
  return db();
}

export { closeDb, db };
