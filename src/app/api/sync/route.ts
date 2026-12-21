import { revalidatePath } from "next/cache";
import { unauthorizedResponse } from "@/lib/auth/session";
import { applySyncEntry } from "@/lib/db/queries/sync";
import { SyncEntry, SyncRequest, type SyncResult } from "@/lib/sync";

export const dynamic = "force-dynamic";

/**
 * Replay of changes made offline (ADR-033). A stable JSON contract rather than a Server Action, because
 * an outbox written by one build may be replayed after a deploy, when Server Action ids have changed.
 * Entries are applied in order, each in its own transaction; one bad entry doesn't block the rest.
 * The response has exactly one result per entry, in request order (the client matches by position).
 */
export async function POST(request: Request) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "expected application/json" }, { status: 415 });
  }

  const parsed = SyncRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });

  const now = new Date();
  const results: SyncResult[] = [];
  for (const raw of parsed.data.entries) {
    const entry = SyncEntry.safeParse(raw);
    if (!entry.success) {
      const id = typeof (raw as { id?: unknown })?.id === "string" ? (raw as { id: string }).id.slice(0, 64) : "";
      results.push({ id, status: "rejected", error: "invalid entry" });
      continue;
    }
    results.push(await applySyncEntry(entry.data, now));
  }

  if (results.some((r) => r.status === "applied")) revalidatePath("/", "layout");
  return Response.json({ results });
}
