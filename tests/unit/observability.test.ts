import { describe, expect, it } from "vitest";
import { AlertLimiter, alertText, formatServerError, isControlFlow } from "@/lib/observability";

const NOW = new Date("2026-12-21T10:00:00Z");

describe("formatServerError", () => {
  it("produces one structured record without query strings or headers", () => {
    const err = Object.assign(new TypeError("boom"), { digest: "123" });
    const r = formatServerError(err, { path: "/lessons/x?q=secret", method: "GET" }, { routePath: "/lessons/[lesson]", routeType: "render" }, "abc1234", NOW);
    expect(r).toMatchObject({ level: "error", ts: NOW.toISOString(), msg: "boom", name: "TypeError", digest: "123", path: "/lessons/x", sha: "abc1234", routeType: "render" });
    expect(JSON.stringify(r)).not.toContain("secret");
    expect(r.stack!.length).toBeLessThanOrEqual(12);
  });
  it("handles non-Error throws and truncates long messages", () => {
    const r = formatServerError("x".repeat(2000), { path: "/", method: "POST" }, {}, "unknown", NOW);
    expect(r.name).toBe("string");
    expect(r.msg).toHaveLength(500);
    expect(r.stack).toBeUndefined();
  });
});

describe("isControlFlow", () => {
  it("ignores redirects and not-found, but not real errors", () => {
    expect(isControlFlow({ digest: "NEXT_REDIRECT;replace;/login;307;" })).toBe(true);
    expect(isControlFlow({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" })).toBe(true);
    expect(isControlFlow(new Error("x"))).toBe(false);
    expect(isControlFlow(Object.assign(new Error("x"), { digest: "999" }))).toBe(false);
  });
});

describe("AlertLimiter", () => {
  it("allows one alert per window", () => {
    const l = new AlertLimiter(60_000);
    expect(l.allow(0)).toBe(true);
    expect(l.allow(59_999)).toBe(false);
    expect(l.allow(60_000)).toBe(true);
  });
});

describe("alertText", () => {
  it("is a one-line summary", () => {
    const r = formatServerError(new Error("db down"), { path: "/", method: "GET" }, {}, "ff5bda8c0ffee", NOW);
    expect(alertText(r)).toBe("Firmware Academy server error (ff5bda8): Error: db down — GET /");
  });
});
