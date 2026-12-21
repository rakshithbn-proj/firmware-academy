// PW-17: a live stream that is aborted or fails part-way must still record the tokens it consumed.
// The Anthropic SDK is replaced by a fake whose stream emits snapshots and then fails, so nothing
// touches the network; the rest of the client (budget, recording, error mapping) is real.
import { EventEmitter } from "node:events";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiUsage } from "@/lib/db/schema";
import { resetEnvCache } from "@/lib/env";
import { closeDb, db, freshDb } from "../support/db";

type Snap = { model: string; stop_reason: string | null; usage: Record<string, number> };
const script: { snaps: Snap[]; fail: () => Error } = { snaps: [], fail: () => new Error("unset") };

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  function fakeStream(_params: unknown, opts?: { signal?: AbortSignal }) {
    const em = new EventEmitter();
    let failure: Error | undefined;
    const run = (async () => {
      await Promise.resolve(); // let the caller attach listeners
      for (const s of script.snaps) {
        em.emit("streamEvent", { type: "content_block_delta", delta: { type: "text_delta", text: "x" } }, s);
      }
      failure = opts?.signal?.aborted ? new actual.APIUserAbortError() : script.fail();
    })();
    return {
      on(name: string, fn: (...a: unknown[]) => void) {
        em.on(name, fn);
        return this;
      },
      async *[Symbol.asyncIterator]() {
        await run;
        for (let i = 0; i < script.snaps.length; i++) yield { type: "content_block_delta", delta: { type: "text_delta", text: "x" } };
        throw failure;
      },
      async finalMessage() {
        await run;
        throw failure;
      },
    };
  }
  class FakeAnthropic extends actual.default {
    constructor(o: ConstructorParameters<typeof actual.default>[0]) {
      super(o);
      (this as unknown as { beta: unknown }).beta = { messages: { stream: fakeStream } };
    }
  }
  return { ...actual, default: FakeAnthropic };
});

const saved = { mock: process.env.AI_MOCK, key: process.env.ANTHROPIC_API_KEY };
beforeEach(async () => {
  await freshDb();
  process.env.AI_MOCK = "0";
  process.env.ANTHROPIC_API_KEY = "test-key-not-real";
  resetEnvCache();
});
afterEach(() => {
  process.env.AI_MOCK = saved.mock;
  if (saved.key === undefined) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = saved.key;
  resetEnvCache();
});
afterAll(closeDb);

const snap = (output: number): Snap => ({
  model: "claude-opus-5-5",
  stop_reason: null,
  usage: { input_tokens: 1200, output_tokens: output, cache_read_input_tokens: 300, cache_creation_input_tokens: 0 },
});

describe("partial usage on failed or aborted streams", () => {
  it("records the last snapshot when the user aborts a tutor stream", async () => {
    const { tutorReply } = await import("@/lib/ai/features");
    const ac = new AbortController();
    ac.abort();
    script.snaps = [snap(1), snap(40), snap(85)];
    await expect(tutorReply({ history: [{ role: "user", content: "hi" }], onText: () => {}, signal: ac.signal })).rejects.toThrow();
    const rows = await db().select().from(aiUsage);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ feature: "tutor", inputTokens: 1200, outputTokens: 85, cacheReadTokens: 300, stopReason: "aborted", mocked: false });
    expect(Number(rows[0].costUsd)).toBeGreaterThan(0);
  });

  it("records usage when the connection drops mid-stream, then reports the error", async () => {
    const { tutorReply } = await import("@/lib/ai/features");
    const { APIConnectionError } = await import("@anthropic-ai/sdk");
    script.snaps = [snap(10), snap(20)];
    script.fail = () => new APIConnectionError({ message: "socket hang up" });
    await expect(tutorReply({ history: [{ role: "user", content: "hi" }], onText: () => {} })).rejects.toThrow("Could not reach the Anthropic API.");
    const rows = await db().select().from(aiUsage);
    expect(rows.map((r) => [r.outputTokens, r.stopReason])).toEqual([[20, "error"]]);
  });

  it("records structured generations that fail after starting", async () => {
    const { generateQuiz } = await import("@/lib/ai/features");
    script.snaps = [snap(500)];
    script.fail = () => new Error("stream ended unexpectedly");
    await expect(
      generateQuiz({ trackTitle: "T", moduleTitle: "M", title: "SPI", summary: "s", objectives: ["o"], contentMd: "## x" }),
    ).rejects.toThrow("stream ended unexpectedly");
    const rows = await db().select().from(aiUsage);
    expect(rows.map((r) => [r.feature, r.outputTokens])).toEqual([["quiz", 500]]);
  });

  it("records nothing when the request fails before the stream starts", async () => {
    const { tutorReply } = await import("@/lib/ai/features");
    script.snaps = [];
    script.fail = () => new Error("boom");
    await expect(tutorReply({ history: [{ role: "user", content: "hi" }], onText: () => {} })).rejects.toThrow("boom");
    expect(await db().select().from(aiUsage)).toHaveLength(0);
  });
});
