import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { clientIp } from "@/lib/auth/rate-limit";
import { safeNext } from "@/lib/auth/redirect";
import { createSessionToken, SESSION_TTL_SECONDS, verifySessionToken } from "@/lib/auth/token";

const SECRET = "a-test-secret-that-is-at-least-32-characters";

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash).toMatch(/^scrypt:\d+:\d+:\d+:[\w-]+:[\w-]+$/);
    expect(hash).not.toContain("$");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
  it("salts hashes", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
  it("rejects malformed stored hashes without throwing", async () => {
    for (const bad of ["", "scrypt:placeholder", "bcrypt:1:2:3:x:y", "scrypt:x:8:1:abc:def", "scrypt:16384:8:1:c2FsdA:"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });
});

describe("session tokens", () => {
  it("round-trips", async () => {
    const t = await createSessionToken(SECRET);
    expect(await verifySessionToken(t, SECRET)).toBe(true);
  });
  it("rejects a token signed with another secret", async () => {
    const t = await createSessionToken("another-secret-that-is-at-least-32-characters");
    expect(await verifySessionToken(t, SECRET)).toBe(false);
  });
  it("rejects expired, missing and garbage tokens", async () => {
    const old = await createSessionToken(SECRET, Date.now() - (SESSION_TTL_SECONDS + 60) * 1000);
    expect(await verifySessionToken(old, SECRET)).toBe(false);
    expect(await verifySessionToken(undefined, SECRET)).toBe(false);
    expect(await verifySessionToken("not.a.jwt", SECRET)).toBe(false);
  });
});

describe("safeNext", () => {
  it("allows relative paths", () => {
    expect(safeNext("/lessons/uart-basics")).toBe("/lessons/uart-basics");
  });
  it("blocks open redirects", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "", undefined, null, "javascript:alert(1)"]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});

describe("clientIp", () => {
  it("prefers X-Real-Ip, then the first X-Forwarded-For hop", () => {
    expect(clientIp(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
