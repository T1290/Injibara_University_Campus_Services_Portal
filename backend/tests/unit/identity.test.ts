import { describe, expect, it } from "vitest";
import { ALL_ROLE_CODES } from "../../src/constants/roles";
import {
  CAMP_SERVE_ID_PREFIX,
  formatUserCode,
  prefixForRole,
  USER_CODE_PATTERN,
} from "../../src/constants/userCode";
import { generateTemporaryPassword } from "../../src/utils/temporaryPassword";

describe("CampServe ID format", () => {
  it("defines a prefix for every supported role", () => {
    for (const role of ALL_ROLE_CODES) {
      expect(CAMP_SERVE_ID_PREFIX[role]).toMatch(/^[A-Z]{3}$/);
    }
    expect(prefixForRole("STUDENT")).toBe("STD");
    expect(prefixForRole("SYSTEM_ADMIN")).toBe("ADM");
    expect(prefixForRole("COORDINATOR")).toBe("SDC");
    expect(prefixForRole("TECHNICIAN")).toBe("TEC");
  });

  it("formats INU-PREFIX-YEAR-SEQUENCE with a four-digit sequence", () => {
    expect(formatUserCode("STD", 2026, 1)).toBe("INU-STD-2026-0001");
    expect(formatUserCode("TEC", 2026, 42)).toBe("INU-TEC-2026-0042");
    expect(formatUserCode("ADM", 2026, 9999)).toBe("INU-ADM-2026-9999");
    expect(USER_CODE_PATTERN.test(formatUserCode("MGT", 2026, 7))).toBe(true);
    expect(USER_CODE_PATTERN.test("student-1")).toBe(false);
  });
});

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
