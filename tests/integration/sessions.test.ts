import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { activeSessions, endOtherSessions, endSession, hasValidSession, requireSession, startSession } from "@/lib/auth/session";
import { createSessionRow, findLiveSession } from "@/lib/auth/session-store";
import { SESSION_COOKIE } from "@/lib/auth/token";
import { listTracks } from "@/lib/db/queries/curriculum";
import { dueCount } from "@/lib/db/queries/flashcards";
import { activitySummary } from "@/lib/db/queries/progress";
import { authSessions } from "@/lib/db/schema";
import { closeDb, db, freshDb } from "../support/db";
import { cookieJar, signInForTest, signOutForTest } from "../support/session";

afterAll(closeDb);
beforeEach(freshDb);

/** Next's redirect() throws an error whose digest starts with NEXT_REDIRECT;...;/login. */
async function expectLoginRedirect(p: Promise<unknown>) {
  await expect(p).rejects.toMatchObject({ digest: expect.stringMatching(/^NEXT_REDIRECT;.*\/login/) });
}

describe("DAL session guard (PW-16)", () => {
  it("lets queries run with a live session", async () => {
    expect((await listTracks()).length).toBeGreaterThan(0);
    expect(await hasValidSession()).toBe(true);
  });

  it("queries throw a redirect to /login without a session cookie", async () => {
    signOutForTest();
    await expectLoginRedirect(listTracks());
    await expectLoginRedirect(dueCount());
    await expectLoginRedirect(activitySummary());
  });

  it("rejects a forged or tampered cookie", async () => {
    cookieJar.set(SESSION_COOKIE, cookieJar.get(SESSION_COOKIE)!.slice(0, -2) + "xx");
    await expectLoginRedirect(listTracks());
  });

  it("rejects a revoked session even though its cookie is correctly signed", async () => {
    await db().update(authSessions).set({ revokedAt: new Date() });
    await expectLoginRedirect(listTracks());
  });

  it("rejects a session whose row has expired", async () => {
    await db().update(authSessions).set({ expiresAt: new Date(Date.now() - 1000) });
    await expectLoginRedirect(requireSession());
  });
});

describe("revocable sessions", () => {
  it("startSession creates a row and a cookie that work", async () => {
    signOutForTest();
    await startSession("Mozilla/5.0 (Linux; Android 14) Chrome/140");
    const s = await requireSession();
    expect(s.userAgent).toContain("Android");
  });

  it("endSession revokes the row server-side and drops the cookie", async () => {
    const before = cookieJar.get(SESSION_COOKIE)!;
    const { id } = await requireSession();
    await endSession();
    expect(cookieJar.has(SESSION_COOKIE)).toBe(false);
    expect(await findLiveSession(db(), id)).toBeNull();
    // A copy of the old cookie (e.g. stolen) no longer works.
    cookieJar.set(SESSION_COOKIE, before);
    await expectLoginRedirect(listTracks());
  });

  it("endOtherSessions keeps this device and revokes the rest", async () => {
    const other1 = await createSessionRow(db(), "laptop");
    const other2 = await createSessionRow(db(), "tablet");
    expect((await activeSessions()).sessions).toHaveLength(3);
    expect(await endOtherSessions()).toBe(2);
    expect(await findLiveSession(db(), other1)).toBeNull();
    expect(await findLiveSession(db(), other2)).toBeNull();
    const { current, sessions } = await activeSessions();
    expect(sessions.map((s) => s.id)).toEqual([current]);
  });

  it("refreshes lastSeenAt at most every ten minutes", async () => {
    const id = await signInForTest(db());
    const t0 = new Date(Date.now() - 60 * 60 * 1000);
    await db().update(authSessions).set({ lastSeenAt: t0 }).where(eq(authSessions.id, id));
    const now = new Date();
    await findLiveSession(db(), id, now);
    const [row] = await db().select().from(authSessions).where(eq(authSessions.id, id));
    expect(row.lastSeenAt.getTime()).toBe(now.getTime());
    await findLiveSession(db(), id, new Date(now.getTime() + 60_000));
    const [row2] = await db().select().from(authSessions).where(eq(authSessions.id, id));
    expect(row2.lastSeenAt.getTime()).toBe(now.getTime());
  });
});
