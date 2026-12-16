import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/utils/password";
import { signAccessToken, verifyAccessToken } from "../src/utils/jwt";
import { generateResetCode } from "../src/utils/resetCode";
import { ApiError } from "../src/utils/apiError";
import { ALL_ROLE_CODES, ROLE_CODES } from "../src/constants/roles";
import {
  completePasswordResetSchema,
  loginSchema,
  passwordSchema,
} from "../src/validators/auth.validator";
import { toSafeUser } from "../src/services/auth.service";
import type { UserWithRoles } from "../src/repositories/user.repository";

describe("password utilities", () => {
  it("hashes and verifies passwords without storing plaintext", async () => {
    const plain = "StrongPass1";
    const hash = await hashPassword(plain);
    expect(hash).not.toBe(plain);
    expect(hash.startsWith("$2")).toBe(true);
    await expect(verifyPassword(plain, hash)).resolves.toBe(true);
    await expect(verifyPassword("WrongPass1", hash)).resolves.toBe(false);
  });
});

describe("JWT utilities", () => {
  it("signs and verifies an access token", () => {
    const token = signAccessToken("11111111-1111-1111-1111-111111111111", 3);
    expect(verifyAccessToken(token)).toEqual({
      sub: "11111111-1111-1111-1111-111111111111",
      ver: 3,
    });
  });

  it("rejects a tampered token", () => {
    const token = signAccessToken("11111111-1111-1111-1111-111111111111", 0);
    const tampered = `${token.slice(0, -2)}aa`;
    expect(() => verifyAccessToken(tampered)).toThrow(ApiError);
  });
});

describe("reset code generation", () => {
  it("creates numeric codes of the requested length", () => {
    const code = generateResetCode(8);
    expect(code).toMatch(/^\d{8}$/);
    expect(generateResetCode(6)).toMatch(/^\d{6}$/);
  });
});

describe("role catalogue", () => {
  it("contains the seven approved operational roles plus management", () => {
    expect(ALL_ROLE_CODES).toHaveLength(8);
    expect(ALL_ROLE_CODES).toEqual(
      expect.arrayContaining([
        ROLE_CODES.STUDENT,
        ROLE_CODES.INSTRUCTOR,
        ROLE_CODES.ADMIN_STAFF,
        ROLE_CODES.COORDINATOR,
        ROLE_CODES.TECHNICIAN,
        ROLE_CODES.SUPERVISOR,
        ROLE_CODES.SYSTEM_ADMIN,
        ROLE_CODES.MANAGEMENT,
      ]),
    );
  });
});

describe("request validation", () => {
  it("normalizes login email and requires a valid address", () => {
    const parsed = loginSchema.parse({ email: "  Student@INU.EDU.ET ", password: "Password1" });
    expect(parsed.email).toBe("student@inu.edu.et");
    expect(loginSchema.safeParse({ email: "not-an-email", password: "Password1" }).success).toBe(false);
  });

  it("enforces password strength rules", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("allletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("GoodPass1").success).toBe(true);
  });

  it("requires a numeric reset code", () => {
    const base = { email: "user@inu.edu.et", newPassword: "GoodPass1" };
    expect(completePasswordResetSchema.safeParse({ ...base, code: "12345678" }).success).toBe(true);
    expect(completePasswordResetSchema.safeParse({ ...base, code: "abcdefgh" }).success).toBe(false);
  });
});

describe("safe user mapping", () => {
  it("never includes passwordHash", () => {
    const fakeUser = {
      id: "u1",
      universityId: "INU1",
      email: "user@inu.edu.et",
      fullName: "Test User",
      phoneNumber: null,
      department: null,
      status: "ACTIVE",
      lastLoginAt: null,
      createdAt: new Date(),
      passwordHash: "should-not-leak",
      tokenVersion: 0,
      roles: [{ role: { code: "STUDENT", name: "Student" } }],
    } as unknown as UserWithRoles;

    const safe = toSafeUser(fakeUser);
    expect("passwordHash" in safe).toBe(false);
    expect(JSON.stringify(safe)).not.toContain("should-not-leak");
    expect(safe.roles).toEqual([{ code: "STUDENT", name: "Student" }]);
  });
});
