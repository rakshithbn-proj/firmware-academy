import { describe, expect, it } from "vitest";
import { enqueue, flush, OUTBOX_KEY, readOutbox } from "@/lib/outbox";
import { effectiveTime, OUTBOX_MAX_ENTRIES, SyncEntry, SYNC_BATCH_MAX } from "@/lib/sync";

class MemStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const now = new Date("2026-12-21T12:00:00Z");

describe("effectiveTime", () => {
  it("keeps the device's time, so offline work counts for the day it happened", () => {
    expect(effectiveTime("2026-12-19T08:30:00Z", now)?.toISOString()).toBe("2026-12-19T08:30:00.000Z");
  });
  it("clamps small clock skew into the past and rejects large skew or very old entries", () => {
    expect(effectiveTime("2026-12-21T12:03:00Z", now)?.toISOString()).toBe(now.toISOString());
    expect(effectiveTime("2026-12-21T13:00:00Z", now)).toBeNull();
    expect(effectiveTime("2026-11-01T00:00:00Z", now)).toBeNull();
  });
});

describe("SyncEntry", () => {
  const base = { id: "a".repeat(32), at: now.toISOString() };
  it("accepts the three kinds", () => {
    expect(SyncEntry.safeParse({ ...base, kind: "quiz", quizId: 3, answers: [0, 1, -1] }).success).toBe(true);
    expect(SyncEntry.safeParse({ ...base, kind: "complete", slug: "gpio", completed: true }).success).toBe(true);
    expect(SyncEntry.safeParse({ ...base, kind: "note", slug: "gpio", body: "BSRR is atomic" }).success).toBe(true);
  });
  it("rejects bad ids, slugs, kinds and oversized fields", () => {
    expect(SyncEntry.safeParse({ ...base, id: "short", kind: "complete", slug: "gpio", completed: true }).success).toBe(false);
    expect(SyncEntry.safeParse({ ...base, kind: "complete", slug: "../etc", completed: true }).success).toBe(false);
    expect(SyncEntry.safeParse({ ...base, kind: "delete-everything" }).success).toBe(false);
    expect(SyncEntry.safeParse({ ...base, kind: "note", slug: "gpio", body: "x".repeat(10001) }).success).toBe(false);
  });
});

describe("outbox", () => {
  it("queues entries with an id and the device time, oldest first", () => {
    const s = new MemStorage();
    expect(enqueue({ kind: "complete", slug: "gpio", completed: true }, s, now)).toBe(true);
    expect(enqueue({ kind: "note", slug: "spi", body: "CPOL" }, s, now)).toBe(true);
    const q = readOutbox(s);
    expect(q.map((e) => e.kind)).toEqual(["complete", "note"]);
    expect(q[0].at).toBe(now.toISOString());
    expect(q[0].id).toMatch(/^[0-9a-f]{32}$/);
    expect(q.every((e) => SyncEntry.safeParse(e).success)).toBe(true);
  });

  it("refuses to grow past its cap and survives corrupt storage", () => {
    const s = new MemStorage();
    for (let i = 0; i < OUTBOX_MAX_ENTRIES; i++) enqueue({ kind: "complete", slug: "gpio", completed: true }, s, now);
    expect(enqueue({ kind: "complete", slug: "gpio", completed: true }, s, now)).toBe(false);
    s.setItem(OUTBOX_KEY, "{not json");
    expect(readOutbox(s)).toEqual([]);
    expect(enqueue({ kind: "complete", slug: "gpio", completed: false }, null, now)).toBe(false);
  });

  it("keeps everything when the network fails, the session expired or the server errors", async () => {
    for (const [fetchImpl, error] of [
      [async () => Promise.reject(new TypeError("Failed to fetch")), "offline"],
      [async () => new Response("", { status: 401 }), "unauthorized"],
      [async () => new Response("", { status: 503 }), "server"],
      [async () => Response.json({ results: [] }), "server"],
    ] as const) {
      const s = new MemStorage();
      enqueue({ kind: "complete", slug: "gpio", completed: true }, s, now);
      const out = await flush(fetchImpl, s);
      expect(out).toMatchObject({ sent: 0, remaining: 1, error });
      expect(readOutbox(s)).toHaveLength(1);
    }
  });

  it("removes applied, duplicate and rejected entries, matching results by position, in batches", async () => {
    const s = new MemStorage();
    const total = SYNC_BATCH_MAX + 3;
    for (let i = 0; i < total; i++) enqueue({ kind: "complete", slug: "gpio", completed: i % 2 === 0 }, s, now);
    const bodies: { entries: { id: string }[] }[] = [];
    const out = await flush(async (_url, init) => {
      const body = JSON.parse(String(init.body)) as { entries: { id: string }[] };
      bodies.push(body);
      return Response.json({
        // The first entry of each batch is "rejected" with an id the server could not read.
        results: body.entries.map((e, i) =>
          i === 0 ? { id: "", status: "rejected", error: "invalid entry" } : { id: e.id, status: i % 3 ? "applied" : "duplicate" },
        ),
      });
    }, s);
    expect(bodies.map((b) => b.entries.length)).toEqual([SYNC_BATCH_MAX, 3]);
    expect(out).toMatchObject({ sent: total - 2, remaining: 0 });
    expect(out.rejected.map((r) => r.id)).toEqual([bodies[0].entries[0].id, bodies[1].entries[0].id]);
    expect(readOutbox(s)).toEqual([]);
  });

  it("keeps entries queued while a flush is in flight", async () => {
    const s = new MemStorage();
    enqueue({ kind: "complete", slug: "gpio", completed: true }, s, now);
    let calls = 0;
    const out = await flush(async (_url, init) => {
      calls++;
      const body = JSON.parse(String(init.body)) as { entries: { id: string }[] };
      if (calls === 1) enqueue({ kind: "note", slug: "spi", body: "added meanwhile" }, s, now);
      return Response.json({ results: body.entries.map((e) => ({ id: e.id, status: "applied" })) });
    }, s);
    expect(calls).toBe(2);
    expect(out).toMatchObject({ sent: 2, remaining: 0 });
  });

  it("shares one flush between concurrent callers, so entries are never sent twice", async () => {
    const s = new MemStorage();
    enqueue({ kind: "complete", slug: "gpio", completed: true }, s, now);
    let calls = 0;
    const fetchImpl = async (_url: string, init: RequestInit) => {
      calls++;
      await new Promise((r) => setTimeout(r, 5));
      const body = JSON.parse(String(init.body)) as { entries: { id: string }[] };
      return Response.json({ results: body.entries.map((e) => ({ id: e.id, status: "applied" })) });
    };
    const [a, b] = await Promise.all([flush(fetchImpl, s), flush(fetchImpl, s)]);
    expect(calls).toBe(1);
    expect(a).toBe(b);
    expect(await flush(fetchImpl, s)).toMatchObject({ sent: 0, remaining: 0 });
  });
});
