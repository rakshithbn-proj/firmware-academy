import { z } from "zod";

/**
 * Offline changes (ADR-033). The device keeps an outbox of these entries and replays them to
 * POST /api/sync. Each has a client-generated id so a replay after a lost response is harmless.
 * Pure: shared by the client outbox and the server handler, no Next or DB imports.
 */

export const OUTBOX_MAX_ENTRIES = 200;
export const SYNC_BATCH_MAX = 50;
/** Changes older than this when they reach the server are rejected rather than back-dated. */
export const SYNC_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** Device clocks drift; a timestamp up to this far in the future is accepted and clamped to now. */
export const SYNC_MAX_SKEW_MS = 5 * 60 * 1000;

const Id = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);
const Slug = z.string().regex(/^[a-z0-9-]{1,100}$/);
const At = z.iso.datetime({ offset: true });

export const SyncEntry = z.discriminatedUnion("kind", [
  z.object({
    id: Id,
    kind: z.literal("quiz"),
    at: At,
    quizId: z.number().int().positive(),
    answers: z.array(z.number().int().min(-1).max(20)).max(20),
    confidence: z.array(z.number().int().min(-1).max(2)).max(20).optional(),
  }),
  z.object({ id: Id, kind: z.literal("complete"), at: At, slug: Slug, completed: z.boolean() }),
  z.object({ id: Id, kind: z.literal("note"), at: At, slug: Slug, body: z.string().trim().min(1).max(10000) }),
]);
export type SyncEntry = z.infer<typeof SyncEntry>;

export const SyncRequest = z.object({ entries: z.array(z.unknown()).min(1).max(SYNC_BATCH_MAX) });

export type SyncStatus = "applied" | "duplicate" | "rejected";
export type SyncResult = { id: string; status: SyncStatus; error?: string };

/**
 * When a change counts as having happened: the device's time, so a quiz taken offline on Monday still
 * counts for Monday's streak. Clamped to the server's clock if slightly in the future; null (reject)
 * if implausibly far in the future or too old.
 */
export function effectiveTime(at: string, now: Date): Date | null {
  const t = new Date(at).getTime();
  if (!Number.isFinite(t)) return null;
  const n = now.getTime();
  if (t > n + SYNC_MAX_SKEW_MS) return null;
  if (t < n - SYNC_MAX_AGE_MS) return null;
  return new Date(Math.min(t, n));
}
