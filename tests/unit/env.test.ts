import { describe, expect, it } from "vitest";
import { aiMockEnabled, aiMode, env, envSchema, resetEnvCache } from "@/lib/env";

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  SESSION_SECRET: "x".repeat(32),
  APP_PASSWORD_HASH: "scrypt:1:2:3:a:b",
};

describe("env schema", () => {
  it("applies defaults", () => {
    const e = envSchema.parse(base);
    expect(e.ANTHROPIC_MODEL).toBe("claude-opus-5-5");
    expect(e.AI_MONTHLY_BUDGET_USD).toBe(20);
    expect(e.AI_MOCK).toBe(false);
    expect(e.INSECURE_COOKIES).toBe(false);
  });
  it("parses boolean flags", () => {
    expect(envSchema.parse({ ...base, AI_MOCK: "1" }).AI_MOCK).toBe(true);
    expect(envSchema.parse({ ...base, AI_MOCK: "true" }).AI_MOCK).toBe(true);
    expect(envSchema.parse({ ...base, AI_MOCK: "0" }).AI_MOCK).toBe(false);
  });
  it("rejects weak secrets and wrong hash formats", () => {
    expect(envSchema.safeParse({ ...base, SESSION_SECRET: "short" }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, APP_PASSWORD_HASH: "plaintext" }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, DATABASE_URL: undefined }).success).toBe(false);
  });
  it("switches AI off (not to fakes) without an API key; mock only when asked", () => {
    expect(aiMode(envSchema.parse({ ...base }))).toBe("off");
    expect(aiMode(envSchema.parse({ ...base, ANTHROPIC_API_KEY: "k" }))).toBe("live");
    expect(aiMode(envSchema.parse({ ...base, AI_MOCK: "1" }))).toBe("mock");
    expect(aiMockEnabled(envSchema.parse({ ...base, AI_MOCK: "0" }))).toBe(false);
    expect(aiMockEnabled(envSchema.parse({ ...base, AI_MOCK: "0", ANTHROPIC_API_KEY: "k" }))).toBe(false);
    expect(aiMockEnabled(envSchema.parse({ ...base, AI_MOCK: "1", ANTHROPIC_API_KEY: "k" }))).toBe(true);
  });

  it("treats empty variables as unset (docker compose passes unset ${VAR} as empty)", () => {
    const saved = { ...process.env };
    Object.assign(process.env, base, { RUNNER_URL: "", RUNNER_TOKEN: "", GITHUB_TOKEN: "", ANTHROPIC_API_KEY: "", AI_MOCK: "" });
    resetEnvCache();
    try {
      const e = env();
      expect(e.RUNNER_URL).toBeUndefined();
      expect(e.GITHUB_TOKEN).toBeUndefined();
      expect(aiMode(e)).toBe("off");
    } finally {
      process.env = saved;
      resetEnvCache();
    }
  });
});
