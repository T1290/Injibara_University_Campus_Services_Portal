import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { UserAccountStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/db";
import { ALL_ROLE_CODES, type RoleCode } from "../../src/constants/roles";
import { hashPassword } from "../../src/utils/password";

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeDb = hasTestDb ? describe : describe.skip;

const TEST_PASSWORD = "TestPass1";
const RESET_PASSWORD = "NewPass1";
const emails = Object.fromEntries(
  ALL_ROLE_CODES.map((code) => [code, `${code.toLowerCase()}@inu.edu.et`]),
) as Record<RoleCode, string>;

describeDb("Phase 3 auth integration", () => {
  const app: Express = createApp();
  const ids: Record<string, string> = {};
  let sharedHash = "";

  async function createUser(
    key: string,
    email: string,
    roles: RoleCode[],
    status: UserAccountStatus = UserAccountStatus.ACTIVE,
  ) {
    const user = await prisma.user.create({
      data: {
        email,
        fullName: `Test ${key}`,
        passwordHash: sharedHash,
        status,
        isEmailVerified: true,
      },
    });

    for (const code of roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code } });
      await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    }

    ids[key] = user.id;
    return user;
  }

  async function login(email: string, password = TEST_PASSWORD) {
    return request(app).post("/api/v1/auth/login").send({ email, password });
  }

  beforeAll(async () => {
    if (!/test/i.test(process.env.TEST_DATABASE_URL ?? "")) {
      throw new Error("Refusing to run integration tests: TEST_DATABASE_URL must contain 'test'");
    }

    sharedHash = await hashPassword(TEST_PASSWORD);

    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "audit_logs","password_reset_tokens","password_reset_codes","notifications","feedback","attachments","status_history","work_updates","assignments","service_requests","service_notices","campus_locations","service_teams","services","service_categories","user_roles","users","roles" RESTART IDENTITY CASCADE;',
    );

    for (const code of ALL_ROLE_CODES) {
      await prisma.role.create({ data: { code, name: code, description: `Test role ${code}` } });
    }

    for (const code of ALL_ROLE_CODES) {
      await createUser(code, emails[code], [code]);
    }

    await createUser("logout", "logout@inu.edu.et", [ALL_ROLE_CODES[0]]);
    await createUser("changepw", "changepw@inu.edu.et", [ALL_ROLE_CODES[0]]);
    await createUser("resetuser", "resetuser@inu.edu.et", [ALL_ROLE_CODES[0]]);
    await createUser("inactive", "inactive@inu.edu.et", [ALL_ROLE_CODES[0]], UserAccountStatus.INACTIVE);
    await createUser("suspended", "suspended@inu.edu.et", [ALL_ROLE_CODES[0]], UserAccountStatus.SUSPENDED);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.passwordResetToken.deleteMany();
  });

  describe("authentication", () => {
    it.each(ALL_ROLE_CODES)("logs in and identifies role %s", async (role) => {
      const response = await login(emails[role]);
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toEqual(expect.any(String));
      expect(response.body.data.user.roles).toEqual(
        expect.arrayContaining([{ code: role, name: expect.any(String) }]),
      );
      expect(JSON.stringify(response.body)).not.toContain("passwordHash");
    });

    it("rejects a wrong password", async () => {
      const response = await login(emails.STUDENT, "WrongPass1");
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
    });

    it("rejects an unknown email", async () => {
      const response = await login("nobody@inu.edu.et");
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
    });

    it("rejects inactive and suspended accounts", async () => {
      const inactive = await login("inactive@inu.edu.et");
      const suspended = await login("suspended@inu.edu.et");
      expect(inactive.status).toBe(403);
      expect(inactive.body.error.code).toBe("ACCOUNT_INACTIVE");
      expect(suspended.status).toBe(403);
    });

    it("requires a bearer token for /auth/me", async () => {
      const response = await request(app).get("/api/v1/auth/me");
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("rejects a malformed token", async () => {
      const response = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", "Bearer not-a-real-token");
      expect(response.status).toBe(401);
    });

    it("returns the safe current user for a valid token", async () => {
      const loginResponse = await login(emails.STUDENT);
      const response = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${loginResponse.body.data.token}`);

      expect(response.status).toBe(200);
      expect(response.body.data.user.email).toBe(emails.STUDENT);
      expect(JSON.stringify(response.body)).not.toContain("passwordHash");
    });
  });

  describe("role-based access control", () => {
    it.each(ALL_ROLE_CODES)("enforces admin-only reset issuance for role %s", async (role) => {
      const loginResponse = await login(emails[role]);
      const token = loginResponse.body.data.token as string;

      const me = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${token}`);
      expect(me.status).toBe(200);

      const reset = await request(app)
        .post(`/api/v1/admin/users/${ids.resetuser}/reset-link`)
        .set("Authorization", `Bearer ${token}`)
        .send({});

      if (role === "SYSTEM_ADMIN") {
        expect(reset.status).toBe(201);
        expect(reset.body.data.resetUrl).toMatch(/\/reset-password\?token=/);
      } else {
        expect(reset.status).toBe(403);
        expect(reset.body.error.code).toBe("FORBIDDEN");
      }
    });
  });

  describe("logout", () => {
    it("revokes the token immediately", async () => {
      const loginResponse = await login("logout@inu.edu.et");
      const token = loginResponse.body.data.token as string;

      const logout = await request(app)
        .post("/api/v1/auth/logout")
        .set("Authorization", `Bearer ${token}`);
      expect(logout.status).toBe(200);

      const me = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${token}`);
      expect(me.status).toBe(401);
      expect(me.body.error.code).toBe("TOKEN_REVOKED");
    });
  });

  describe("change password", () => {
    it("changes the password, revokes old tokens, and returns a fresh token", async () => {
      const firstLogin = await login("changepw@inu.edu.et");
      const oldToken = firstLogin.body.data.token as string;

      const change = await request(app)
        .post("/api/v1/auth/change-password")
        .set("Authorization", `Bearer ${oldToken}`)
        .send({ currentPassword: TEST_PASSWORD, newPassword: "ChangedPass1" });

      expect(change.status).toBe(200);
      const newToken = change.body.data.token as string;
      expect(newToken).toEqual(expect.any(String));

      expect(
        (
          await request(app)
            .get("/api/v1/auth/me")
            .set("Authorization", `Bearer ${oldToken}`)
        ).status,
      ).toBe(401);

      expect(
        (
          await request(app)
            .get("/api/v1/auth/me")
            .set("Authorization", `Bearer ${newToken}`)
        ).status,
      ).toBe(200);

      expect((await login("changepw@inu.edu.et", TEST_PASSWORD)).status).toBe(401);
      expect((await login("changepw@inu.edu.et", "ChangedPass1")).status).toBe(200);
    });

    it("rejects an incorrect current password", async () => {
      const loginResponse = await login(emails.STUDENT);
      const response = await request(app)
        .post("/api/v1/auth/change-password")
        .set("Authorization", `Bearer ${loginResponse.body.data.token}`)
        .send({ currentPassword: "WrongPass1", newPassword: "ChangedPass1" });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("INVALID_CURRENT_PASSWORD");
    });
  });

  describe("administrator-issued reset links", () => {
    let adminToken = "";

    async function issueLink(targetId = ids.resetuser) {
      if (!adminToken) {
        const response = await login(emails.SYSTEM_ADMIN);
        adminToken = response.body.data.token as string;
      }
      const response = await request(app)
        .post(`/api/v1/admin/users/${targetId}/reset-link`)
        .set("Authorization", `Bearer ${adminToken}`);
      return {
        status: response.status,
        resetUrl: (response.body?.data?.resetUrl ?? "") as string,
        expiresAt: (response.body?.data?.expiresAt ?? "") as string,
        code: response.body?.error?.code as string | undefined,
      };
    }

    const tokenFrom = (resetUrl: string) => new URL(resetUrl).searchParams.get("token") as string;

    it("issues a one-time link expiring after 20 minutes", async () => {
      const { status, resetUrl, expiresAt } = await issueLink();
      expect(status).toBe(201);
      expect(resetUrl).toMatch(/^http:\/\/localhost:5173\/reset-password\?token=[0-9a-f]{64}$/);

      const minutes = (new Date(expiresAt).getTime() - Date.now()) / 60_000;
      expect(minutes).toBeGreaterThan(19);
      expect(minutes).toBeLessThanOrEqual(20);

      const stored = await prisma.passwordResetToken.findFirst({
        where: { userId: ids.resetuser },
        orderBy: { createdAt: "desc" },
      });
      expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(stored?.tokenHash).not.toContain(tokenFrom(resetUrl));
      expect(stored?.issuedByUserId).toBe(ids.SYSTEM_ADMIN);
    });

    it("resets the password through the issued link and revokes sessions", async () => {
      const loginBefore = await login("resetuser@inu.edu.et");
      expect(loginBefore.status).toBe(200);
      const oldToken = loginBefore.body.data.token as string;

      const { resetUrl } = await issueLink();
      const reset = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token: tokenFrom(resetUrl), newPassword: RESET_PASSWORD });
      expect(reset.status).toBe(200);

      const me = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${oldToken}`);
      expect(me.status).toBe(401);
      expect(me.body.error.code).toBe("TOKEN_REVOKED");

      const oldLogin = await login("resetuser@inu.edu.et");
      expect(oldLogin.status).toBe(401);
      const newLogin = await login("resetuser@inu.edu.et", RESET_PASSWORD);
      expect(newLogin.status).toBe(200);
    });

    it("rejects a reused link", async () => {
      const { resetUrl } = await issueLink();
      const token = tokenFrom(resetUrl);

      await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token, newPassword: "AnotherPass1" });
      const reuse = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token, newPassword: "AnotherPass1" });

      expect(reuse.status).toBe(400);
      expect(reuse.body.error.code).toBe("RESET_TOKEN_USED");
    });

    it("rejects an expired link", async () => {
      const { resetUrl } = await issueLink();
      await prisma.passwordResetToken.updateMany({
        where: { userId: ids.resetuser, usedAt: null },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });

      const response = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token: tokenFrom(resetUrl), newPassword: "AnotherPass1" });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("RESET_TOKEN_EXPIRED");
    });

    it("supersedes earlier links when a new one is issued", async () => {
      const first = await issueLink();
      const second = await issueLink();
      expect(second.resetUrl).not.toBe(first.resetUrl);

      const firstValidate = await request(app)
        .get("/api/v1/auth/reset-password/validate")
        .query({ token: tokenFrom(first.resetUrl) });
      expect(firstValidate.status).toBe(400);

      const secondValidate = await request(app)
        .get("/api/v1/auth/reset-password/validate")
        .query({ token: tokenFrom(second.resetUrl) });
      expect(secondValidate.status).toBe(200);
    });

    it("refuses to issue a link for an inactive account", async () => {
      const { status, code } = await issueLink(ids.inactive);
      expect(status).toBe(400);
      expect(code).toBe("ACCOUNT_NOT_ACTIVE");
    });

    it("returns 404 for an unknown target account", async () => {
      const { status } = await issueLink("00000000-0000-4000-8000-000000000000");
      expect(status).toBe(404);
    });
  });
});
