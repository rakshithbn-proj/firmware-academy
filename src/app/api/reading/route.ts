import { z } from "zod";
import { unauthorizedResponse } from "@/lib/auth/session";
import { getLesson } from "@/lib/db/queries/curriculum";
import { saveReadingPosition } from "@/lib/db/queries/library";

export const dynamic = "force-dynamic";

const Body = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,100}$/),
  pct: z.number().min(0).max(1),
  anchor: z.string().max(200).nullable(),
});

/** Saves the reading position for exact resume. Accepts sendBeacon (text/plain JSON) on page hide. */
export async function POST(request: Request) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
  const lesson = await getLesson(parsed.data.slug);
  if (!lesson) return Response.json({ error: "not found" }, { status: 404 });
  await saveReadingPosition(lesson.id, parsed.data.pct, parsed.data.anchor || null);
  return new Response(null, { status: 204 });
}
