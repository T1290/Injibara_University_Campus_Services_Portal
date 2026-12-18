import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/db";
import { hashPassword } from "../../src/utils/password";

/**
 * Identity management and mandatory first-login password setup against a real
 * PostgreSQL test database. Runs only when TEST_DATABASE_URL is configured.
 */
const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeDb = hasTestDb ? describe : describe.skip;

const ADMIN_PASSWORD = "AdminPass1";
const TEMP_PASSWORD_POLICY = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%&*]).{16}$/;
const stamp = Date.now().toString(36);

describeDb("identity and first-time authentication", () => {
  const app = createApp();
  let adminToken = "";
  let adminId = "";
  const createdUserIds: string[] = [];
  const emails = {
    student: `identity.student.${stamp}@inu.test`,
    expired: `identity.expired.${stamp}@inu.test`,
  };
  let studentId = "";
  let studentCode = "";
  let temporaryPassword = "";
  let studentToken = "";

  beforeAll(async () => {
    if (!/test/i.test(process.env.TEST_DATABASE_URL ?? "")) {
      throw new Error("Refusing to run identity tests: TEST_DATABASE_URL must contain 'test'");
    }

    const adminRole = await prisma.role.upsert({
      where: { code: "SYSTEM_ADMIN" },
      update: {},
      create: { code: "SYSTEM_ADMIN", name: "SYSTEM_ADMIN", description: "Test role" },
    });
    await prisma.role.upsert({
      where: { code: "STUDENT" },
      update: {},
      create: { code: "STUDENT", name: "STUDENT", description: "Test role" },
    });

    const admin = await prisma.user.create({
      data: {
        email: `identity.admin.${stamp}@inu.test`,
        fullName: "Identity Admin",
        passwordHash: await hashPassword(ADMIN_PASSWORD),
        status: "ACTIVE",
        isEmailVerified: true,
      },
    });
    adminId = admin.id;
    createdUserIds.push(admin.id);
    await prisma.userRole.create({ data: { userId: admin.id, roleId: adminRole.id } });

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: admin.email, password: ADMIN_PASSWORD });
    expect(login.status).toBe(200);
    adminToken = login.body.data.token;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorUserId: { in: createdUserIds } }, { targetUserId: { in: createdUserIds } }] },
      });
      await prisma.userRole.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it("creates an account with a generated CampServe ID and temporary password", async () => {
    const response = await request(app)
      .post("/api/v1/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "Identity Student",
        email: emails.student,
        universityId: `UNI-${stamp}`,
        department: "Software Engineering",
        roleCodes: ["STUDENT"],
        status: "ACTIVE",
      });

    expect(response.status).toBe(201);
    studentId = response.body.data.user.id;
    createdUserIds.push(studentId);
    studentCode = response.body.data.user.userCode;
    temporaryPassword = response.body.data.temporaryPassword;

    expect(studentCode).toMatch(/^INU-STD-\d{4}-\d{4}$/);
    expect(temporaryPassword).toMatch(TEMP_PASSWORD_POLICY);
    expect(response.body.data.user.mustChangePassword).toBe(true);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: studentId } });
    expect(stored.passwordHash).toMatch(/^\$2/);
    expect(stored.passwordHash).not.toBe(temporaryPassword);
  });

  it("never exposes the temporary password through list or detail endpoints", async () => {
    const list = await request(app)
      .get(`/api/v1/admin/users?q=${encodeURIComponent(emails.student)}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toContain(temporaryPassword);

    const detail = await request(app)
      .get(`/api/v1/admin/users/${studentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(detail.status).toBe(200);
    expect(JSON.stringify(detail.body)).not.toContain(temporaryPassword);
    expect(JSON.stringify(detail.body)).not.toContain("passwordHash");
  });

  it("rejects duplicate university IDs and emails", async () => {
    const duplicateUniversityId = await request(app)
      .post("/api/v1/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "Duplicate Student",
        email: `identity.dup.${stamp}@inu.test`,
        universityId: `UNI-${stamp}`,
        roleCodes: ["STUDENT"],
        status: "ACTIVE",
      });
    expect(duplicateUniversityId.status).toBe(409);

    const duplicateEmail = await request(app)
      .post("/api/v1/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ fullName: "Duplicate Email", email: emails.student, roleCodes: ["STUDENT"] });
    expect(duplicateEmail.status).toBe(409);
  });

  it("authenticates with the CampServe ID and the temporary password", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: studentCode, password: temporaryPassword });

    expect(response.status).toBe(200);
    expect(response.body.data.user.mustChangePassword).toBe(true);
    expect(response.body.data.user.userCode).toBe(studentCode);
    expect(response.body.data.user.roles.map((role: { code: string }) => role.code)).toEqual(["STUDENT"]);
    studentToken = response.body.data.token;
  });

  it("blocks dashboards and data until the password is replaced", async () => {
    const catalog = await request(app)
      .get("/api/v1/catalog/categories")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(catalog.status).toBe(403);
    expect(catalog.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const requests = await request(app)
      .get("/api/v1/requests")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(requests.status).toBe(403);
    expect(requests.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(me.status).toBe(200);
  });

  it("rejects a weak personal password", async () => {
    const response = await request(app)
      .post("/api/v1/auth/first-login/change-password")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ newPassword: "Short123" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("sets a personal password, revokes the temporary session and unlocks the dashboard", async () => {
    const response = await request(app)
      .post("/api/v1/auth/first-login/change-password")
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ newPassword: "PersonalPass123" });
    expect(response.status).toBe(200);
    expect(response.body.data.user.mustChangePassword).toBe(false);

    const oldSession = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(oldSession.status).toBe(401);
    expect(oldSession.body.error.code).toBe("TOKEN_REVOKED");

    const freshToken = response.body.data.token as string;
    const catalog = await request(app)
      .get("/api/v1/catalog/categories")
      .set("Authorization", `Bearer ${freshToken}`);
    expect(catalog.status).toBe(200);
  });

  it("logs in afterwards with either the CampServe ID or the email", async () => {
    const byCode = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: studentCode, password: "PersonalPass123" });
    expect(byCode.status).toBe(200);

    const byEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: emails.student, password: "PersonalPass123" });
    expect(byEmail.status).toBe(200);

    const withTemporary = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: studentCode, password: temporaryPassword });
    expect(withTemporary.status).toBe(401);
  });

  it("rejects an expired temporary password", async () => {
    const created = await request(app)
      .post("/api/v1/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ fullName: "Expired Credential", email: emails.expired, roleCodes: ["STUDENT"] });
    expect(created.status).toBe(201);
    createdUserIds.push(created.body.data.user.id);

    await prisma.user.update({
      where: { id: created.body.data.user.id },
      data: { temporaryPasswordExpiresAt: new Date(Date.now() - 60_000) },
    });

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: created.body.data.user.userCode, password: created.body.data.temporaryPassword });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe("TEMPORARY_PASSWORD_EXPIRED");
  });

  it("does not allow the first-login step twice", async () => {
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: studentCode, password: "PersonalPass123" });
    const response = await request(app)
      .post("/api/v1/auth/first-login/change-password")
      .set("Authorization", `Bearer ${login.body.data.token}`)
      .send({ newPassword: "AnotherPass123" });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("PASSWORD_CHANGE_NOT_REQUIRED");
  });

  it("does not let ordinary users create accounts", async () => {
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: studentCode, password: "PersonalPass123" });
    const freshToken = login.body.data.token as string;

    const denied = await request(app)
      .post("/api/v1/admin/users")
      .set("Authorization", `Bearer ${freshToken}`)
      .send({ fullName: "Nope", email: `nope.${stamp}@inu.test`, roleCodes: ["STUDENT"] });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });
});
