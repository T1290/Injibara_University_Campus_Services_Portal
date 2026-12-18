import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/db";
import * as emailService from "../../src/services/email.service";
import { hashPassword } from "../../src/utils/password";
import { hashPasswordResetToken } from "../../src/utils/passwordResetToken";

// Email delivery is mocked so the test can capture the reset link without an
// SMTP server. Actual email delivery is never claimed by this suite.
vi.mock("../../src/services/email.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/email.service")>();
  return {
    ...actual,
    sendPasswordResetEmail: vi.fn(async () => ({
      delivered: false,
      reason: "SMTP_NOT_CONFIGURED" as const,
    })),
  };
});

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeDb = hasTestDb ? describe : describe.skip;

const OLD_PASSWORD = "OriginalPass1";
const NEW_PASSWORD = "UpdatedPass1";

describeDb("email-based password recovery", () => {
  const app = createApp();
  const email = `recovery.${Date.now()}@inu.test`;
  let userId = "";
  const sendMock = vi.mocked(emailService.sendPasswordResetEmail);

  const latestToken = () => {
    const input = sendMock.mock.calls.at(-1)?.[0];
    if (!input) throw new Error("No password reset email was captured");
    return new URL(input.resetUrl).searchParams.get("token") as string;
  };

  beforeAll(async () => {
    if (!/test/i.test(process.env.TEST_DATABASE_URL ?? "")) {
      throw new Error("Refusing to run recovery tests: TEST_DATABASE_URL must contain 'test'");
    }

    const role = await prisma.role.upsert({
      where: { code: "STUDENT" },
      update: {},
      create: { code: "STUDENT", name: "Student", description: "Test role" },
    });
    const user = await prisma.user.create({
      data: {
        email,
        universityId: `REC-${Date.now()}`,
        fullName: "Recovery Test User",
        passwordHash: await hashPassword(OLD_PASSWORD),
        status: "ACTIVE",
        isEmailVerified: true,
      },
    });
    userId = user.id;
    await prisma.userRole.create({ data: { userId, roleId: role.id } });
  });

  afterAll(async () => {
    if (userId) {
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorUserId: userId }, { targetUserId: userId }] },
      });
      await prisma.userRole.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
  });

  it("returns the same generic response for known and unknown accounts", async () => {
    sendMock.mockClear();

    const known = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email });
    const unknown = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: `nobody.${Date.now()}@inu.test` });

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.data.message).toBe(unknown.body.data.message);
    expect(known.body.data.message).toContain("If an active account matches");
    // Only the real account triggers an email.
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid email format", async () => {
    const response = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "not-an-email" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("supports recovery by university ID", async () => {
    sendMock.mockClear();
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

    const response = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ universityId: stored.universityId });
    expect(response.status).toBe(200);
    expect(sendMock).toHaveBeenCalledTimes(1);

    const unknown = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ universityId: "NO-SUCH-ID" });
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.message).toBe(response.body.data.message);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("validates the emailed token", async () => {
    const token = latestToken();
    const response = await request(app)
      .get("/api/v1/auth/reset-password/validate")
      .query({ token });
    expect(response.status).toBe(200);
    expect(response.body.data.valid).toBe(true);
  });

  it("rejects an unknown token", async () => {
    const response = await request(app)
      .get("/api/v1/auth/reset-password/validate")
      .query({ token: "x".repeat(43) });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_RESET_TOKEN");
  });

  it("rejects a weak password", async () => {
    const response = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: latestToken(), newPassword: "short" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("resets the password, consumes the token and revokes existing sessions", async () => {
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: OLD_PASSWORD });
    expect(login.status).toBe(200);
    const oldSessionToken = login.body.data.token as string;

    const token = latestToken();
    const reset = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token, newPassword: NEW_PASSWORD });
    expect(reset.status).toBe(200);

    const revoked = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${oldSessionToken}`);
    expect(revoked.status).toBe(401);
    expect(revoked.body.error.code).toBe("TOKEN_REVOKED");

    const oldLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: OLD_PASSWORD });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: NEW_PASSWORD });
    expect(newLogin.status).toBe(200);
  });

  it("prevents reusing a consumed reset link", async () => {
    const token = latestToken();
    const reuse = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token, newPassword: "AnotherPass1" });
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.code).toBe("RESET_TOKEN_USED");

    const validate = await request(app)
      .get("/api/v1/auth/reset-password/validate")
      .query({ token });
    expect(validate.status).toBe(400);
  });

  it("rejects an expired token", async () => {
    const raw = "expired-token-for-testing-1234567890abcdef";
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: hashPasswordResetToken(raw),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const response = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: raw, newPassword: "AnotherPass1" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("RESET_TOKEN_EXPIRED");
  });

  it("supersedes earlier links when recovery is requested again", async () => {
    sendMock.mockClear();
    await request(app).post("/api/v1/auth/forgot-password").send({ email });
    const first = latestToken();

    await request(app).post("/api/v1/auth/forgot-password").send({ email });
    const second = latestToken();
    expect(second).not.toBe(first);

    const firstResponse = await request(app)
      .get("/api/v1/auth/reset-password/validate")
      .query({ token: first });
    expect(firstResponse.status).toBe(400);
    expect(firstResponse.body.error.code).toBe("RESET_TOKEN_USED");

    const secondResponse = await request(app)
      .get("/api/v1/auth/reset-password/validate")
      .query({ token: second });
    expect(secondResponse.status).toBe(200);
  });

  it("still returns the generic response when email delivery fails", async () => {
    sendMock.mockResolvedValueOnce({ delivered: false, reason: "EMAIL_DELIVERY_FAILED" });
    const response = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email });
    expect(response.status).toBe(200);
    expect(response.body.data.message).toContain("If an active account matches");
  });
});
