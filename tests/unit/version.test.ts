import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/version/route";
import { buildInfo } from "@/lib/version";

const SHA = "ff5bda8c0ffee0123456789abcdef0123456789a";

describe("buildInfo", () => {
  it("accepts a full or short hex commit id", () => {
    expect(buildInfo(SHA)).toEqual({ sha: SHA, shortSha: "ff5bda8" });
    expect(buildInfo(" FF5BDA8 ")).toEqual({ sha: "ff5bda8", shortSha: "ff5bda8" });
  });
  it("reports unknown for missing or malformed values", () => {
    for (const v of [undefined, "", "unknown", "main", "zz5bda8", "ff5bd"]) {
      expect(buildInfo(v).sha).toBe("unknown");
    }
  });
});

describe("GET /api/version", () => {
  const saved = process.env.GIT_SHA;
  afterEach(() => {
    if (saved === undefined) delete process.env.GIT_SHA;
    else process.env.GIT_SHA = saved;
  });
  it("returns the baked-in commit, uncached", async () => {
    process.env.GIT_SHA = SHA;
    const res = GET();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ sha: SHA, shortSha: "ff5bda8" });
  });
});
