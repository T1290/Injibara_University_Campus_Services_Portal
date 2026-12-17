import { describe, expect, it } from "vitest";
import {
  buildPasswordResetUrl,
  generatePasswordResetToken,
  hashPasswordResetToken,
  passwordResetTokenExpiry,
} from "../../src/utils/passwordResetToken";

describe("password reset tokens", () => {
  it("generates high-entropy, URL-safe tokens", () => {
    const token = generatePasswordResetToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(generatePasswordResetToken()).not.toBe(token);
  });

  it("hashes tokens deterministically without exposing the raw value", () => {
    const token = generatePasswordResetToken();
    const hash = hashPasswordResetToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashPasswordResetToken(token));
    expect(hash).not.toContain(token);
    expect(hashPasswordResetToken(generatePasswordResetToken())).not.toBe(hash);
  });

  it("sets an expiry in the future", () => {
    const before = Date.now();
    const expiresAt = passwordResetTokenExpiry(30);
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + 29 * 60_000);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(before + 31 * 60_000);
  });

  it("builds a frontend reset URL with an encoded token", () => {
    const url = buildPasswordResetUrl("http://localhost:5173/", "abc-_123");
    expect(url).toBe("http://localhost:5173/reset-password?token=abc-_123");
    expect(buildPasswordResetUrl("https://portal.inu.edu.et", "a+b/c=")).toBe(
      "https://portal.inu.edu.et/reset-password?token=a%2Bb%2Fc%3D",
    );
  });
});
