import { OUTBOX_MAX_ENTRIES, SYNC_BATCH_MAX, type SyncEntry, type SyncResult } from "./sync";

/**
 * The device's outbox of changes made while offline (ADR-033). Entries live in localStorage until the
 * server confirms them; flush() replays them in order to POST /api/sync. No React or Next imports, so
 * it can be unit-tested with a fake storage and fetch.
 */

export const OUTBOX_KEY = "fa-outbox";
export const OUTBOX_EVENT = "fa-outbox-changed";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;
type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Distributive Omit, so each member of the union keeps its own fields. */
export type NewEntry = SyncEntry extends infer E ? (E extends SyncEntry ? Omit<E, "id" | "at"> : never) : never;

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OUTBOX_EVENT));
}

export function readOutbox(storage: Storage | null = browserStorage()): SyncEntry[] {
  try {
    const raw = storage?.getItem(OUTBOX_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as SyncEntry[]) : [];
  } catch {
    return [];
  }
}

function writeOutbox(entries: SyncEntry[], storage: Storage | null) {
  storage?.setItem(OUTBOX_KEY, JSON.stringify(entries));
  notify();
}

export function newEntryId(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

/**
 * Queue a change. Returns false if it could not be stored (no storage, quota, or the outbox is full),
 * in which case the caller must tell the user the change was not saved.
 */
export function enqueue(change: NewEntry, storage: Storage | null = browserStorage(), now = new Date()): boolean {
  if (!storage) return false;
  const entries = readOutbox(storage);
  if (entries.length >= OUTBOX_MAX_ENTRIES) return false;
  try {
    writeOutbox([...entries, { ...change, id: newEntryId(), at: now.toISOString() } as SyncEntry], storage);
    return true;
  } catch {
    return false;
  }
}

export type FlushOutcome = { sent: number; remaining: number; rejected: SyncResult[]; error?: "offline" | "unauthorized" | "server" };

/**
 * Send queued entries in batches, oldest first. Entries the server applied, had already applied, or
 * rejected are removed; on a network error, 401 or 5xx everything stays queued for the next attempt.
 */
export function flush(fetchImpl: Fetch = fetch, storage: Storage | null = browserStorage()): Promise<FlushOutcome> {
  // Single flight: callers that arrive while a flush is running (the "online" event, the foreground
  // event and "Sync now" can all fire together) share it instead of sending the same entries twice.
  inFlight ??= flushOnce(fetchImpl, storage).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

let inFlight: Promise<FlushOutcome> | null = null;

async function flushOnce(fetchImpl: Fetch, storage: Storage | null): Promise<FlushOutcome> {
  let sent = 0;
  const rejected: SyncResult[] = [];
  for (;;) {
    const entries = readOutbox(storage);
    if (entries.length === 0) return { sent, remaining: 0, rejected };
    const batch = entries.slice(0, SYNC_BATCH_MAX);
    let res: Response;
    try {
      res = await fetchImpl("/api/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entries: batch }),
        credentials: "same-origin",
      });
    } catch {
      return { sent, remaining: entries.length, rejected, error: "offline" };
    }
    if (res.status === 401) return { sent, remaining: entries.length, rejected, error: "unauthorized" };
    if (!res.ok) return { sent, remaining: entries.length, rejected, error: "server" };
    const body = (await res.json().catch(() => null)) as { results?: SyncResult[] } | null;
    const results = Array.isArray(body?.results) ? body.results : [];
    // One result per entry, in request order (the server guarantees this; ids of invalid entries may
    // not be echoable, so match by position).
    if (results.length !== batch.length) return { sent, remaining: entries.length, rejected, error: "server" };
    const done = new Set(batch.map((e) => e.id));
    results.forEach((r, i) => {
      if (r.status === "rejected") rejected.push({ ...r, id: batch[i].id });
      else sent++;
    });
    // Re-read: entries may have been queued while the request was in flight.
    writeOutbox(
      readOutbox(storage).filter((e) => !done.has(e.id)),
      storage,
    );
  }
}

/** True for the error a Server Action call or fetch throws when the device has no connection. */
export function looksOffline(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return err instanceof TypeError;
}
