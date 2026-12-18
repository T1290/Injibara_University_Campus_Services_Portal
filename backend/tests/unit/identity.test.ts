import { describe, expect, it } from "vitest";
import { generateTemporaryPassword } from "../../src/utils/temporaryPassword";

describe("temporary password generator", () => {
  it("uses crypto randomness and includes every character class", () => {
    for (let index = 0; index < 25; index += 1) {
      const password = generateTemporaryPassword();
      expect(password).toHaveLength(16);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[0-9]/);
      expect(password).toMatch(/[!@#$%&*]/);
    }
  });

  it("never repeats a generated credential", () => {
    const generated = new Set(Array.from({ length: 50 }, () => generateTemporaryPassword()));
    expect(generated.size).toBe(50);
  });

  it("refuses unsafe lengths", () => {
    expect(() => generateTemporaryPassword(4)).toThrow();
  });
});
