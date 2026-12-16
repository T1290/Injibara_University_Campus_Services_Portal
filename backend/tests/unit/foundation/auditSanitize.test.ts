import { describe, expect, it } from "vitest";
import { sanitizeAuditMetadata } from "../../../src/services/audit.service";

describe("audit metadata sanitisation", () => {
  it("redacts secret-bearing keys at any depth", () => {
    const sanitized = sanitizeAuditMetadata({
      email: "user@inu.edu.et",
      password: "plain-text",
      nested: {
        token: "jwt-value",
        resetCode: "12345678",
        codeHash: "$2b$hash",
        authorization: "Bearer abc",
        apiKey: "secret",
        safe: "visible",
      },
    });

    expect(sanitized).toEqual({
      email: "user@inu.edu.et",
      password: "[REDACTED]",
      nested: {
        token: "[REDACTED]",
        resetCode: "[REDACTED]",
        codeHash: "[REDACTED]",
        authorization: "[REDACTED]",
        apiKey: "[REDACTED]",
        safe: "visible",
      },
    });
    expect(JSON.stringify(sanitized)).not.toContain("plain-text");
    expect(JSON.stringify(sanitized)).not.toContain("jwt-value");
    expect(JSON.stringify(sanitized)).not.toContain("12345678");
  });

  it("preserves safe values and serialises dates", () => {
    const date = new Date("2026-05-01T10:00:00Z");
    expect(
      sanitizeAuditMetadata({ status: "ACTIVE", count: 2, enabled: true, changedAt: date }),
    ).toEqual({ status: "ACTIVE", count: 2, enabled: true, changedAt: date.toISOString() });
  });

  it("returns undefined for empty input", () => {
    expect(sanitizeAuditMetadata(undefined)).toBeUndefined();
    expect(sanitizeAuditMetadata(null)).toBeUndefined();
  });

  it("bounds deep structures", () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 1 } } } } } } };
    const sanitized = sanitizeAuditMetadata(deep) as Record<string, never>;
    const chain = (sanitized as unknown as { a: { b: { c: { d: { e: { f: string } } } } } });
    expect(chain.a.b.c.d.e.f).toBe("[MAX_DEPTH]");
  });

  it("truncates long arrays and strings", () => {
    const array = Array.from({ length: 60 }, (_value, index) => index);
    const sanitized = sanitizeAuditMetadata({ array }) as { array: unknown[] };
    expect(sanitized.array).toHaveLength(51);
    expect(sanitized.array[50]).toBe("[TRUNCATED]");

    const long = sanitizeAuditMetadata({ note: "x".repeat(600) }) as { note: string };
    expect(long.note.endsWith("[TRUNCATED]")).toBe(true);
    expect(long.note.length).toBeLessThan(600);
  });
});
