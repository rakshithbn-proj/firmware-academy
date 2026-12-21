import { closeDb, db } from "@/lib/db/client";
import { seedCurriculum } from "@/lib/db/seed/seed";
import { resetDatabase } from "./reset-db";
import { signInForTest } from "./session";

/** Truncate everything, re-seed the curriculum and sign in (queries require a session). Call in beforeEach. */
export async function freshDb() {
  await resetDatabase(db());
  await seedCurriculum(db());
  await signInForTest(db());
  return db();
}

export { closeDb, db };
