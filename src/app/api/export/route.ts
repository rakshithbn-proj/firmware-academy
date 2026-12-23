import { unauthorizedResponse } from "@/lib/auth/session";
import { exportLearnerData } from "@/lib/db/queries/export";
import { exportFilename } from "@/lib/learning/export";

export const dynamic = "force-dynamic";

/** "Download my data" in Settings: everything the learner created, as one JSON file. */
export async function GET() {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const now = new Date();
  return new Response(JSON.stringify(await exportLearnerData(now), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="${exportFilename(now)}"`,
    },
  });
}
