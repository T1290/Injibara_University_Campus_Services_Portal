import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/db";
import { ALL_ROLE_CODES, type RoleCode } from "../../src/constants/roles";
import { UPLOAD_DIR } from "../../src/middleware/upload";
import { hashPassword } from "../../src/utils/password";
import { createNotification } from "../../src/services/notification.service";

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeDb = hasTestDb ? describe : describe.skip;

const PASSWORD = "ProfilePass1";
const stamp = Date.now().toString(36);
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

describeDb("profile and settings for every role", () => {
  const app = createApp();
  const accounts: Record<string, { id: string; email: string; token: string }> = {};

  beforeAll(async () => {
    if (!/test/i.test(process.env.TEST_DATABASE_URL ?? "")) {
      throw new Error("Refusing to run profile tests: TEST_DATABASE_URL must contain 'test'");
    }
    const passwordHash = await hashPassword(PASSWORD);
    for (const code of ALL_ROLE_CODES) {
      const role = await prisma.role.upsert({
        where: { code },
        update: {},
        create: { code, name: code, description: `Test role ${code}` },
      });
      const email = `profile.${code.toLowerCase()}.${stamp}@inu.test`;
      const user = await prisma.user.create({
        data: {
          email,
          fullName: `Profile ${code}`,
          universityId: `P-${code}-${stamp}`,
          department: "Software Engineering",
          passwordHash,
          status: "ACTIVE",
        },
      });
      await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
      const login = await request(app).post("/api/v1/auth/login").send({ email, password: PASSWORD });
      expect(login.status, `login ${code}`).toBe(200);
      accounts[code] = { id: user.id, email, token: login.body.data.token };
    }
  });

  afterAll(async () => {
    const userIds = Object.values(accounts).map((account) => account.id);
    if (userIds.length > 0) {
      const avatars = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { avatarStoredName: true },
      });
      for (const avatar of avatars) {
        if (avatar.avatarStoredName) {
          fs.rmSync(path.join(UPLOAD_DIR, path.basename(avatar.avatarStoredName)), { force: true });
        }
      }
      await prisma.userPreferences.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorUserId: { in: userIds } }, { targetUserId: { in: userIds } }] },
      });
      await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  it.each(ALL_ROLE_CODES)("%s can read its own profile", async (code) => {
    const response = await request(app)
      .get("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${accounts[code].token}`);

    expect(response.status).toBe(200);
    const profile = response.body.data.profile;
    expect(profile.id).toBe(accounts[code].id);
    expect(profile.email).toBe(accounts[code].email);
    expect(profile.roles.map((role: { code: RoleCode }) => role.code)).toEqual([code]);
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it.each(ALL_ROLE_CODES)("%s can update permitted fields only", async (code) => {
    const token = accounts[code].token;
    const before = await prisma.user.findUniqueOrThrow({ where: { id: accounts[code].id } });

    const update = await request(app)
      .patch("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({
        fullName: `Updated ${code}`,
        phoneNumber: "+251900000000",
        // These must never be accepted from self-service:
        universityId: "HACKED-ID",
        roleCodes: ["SYSTEM_ADMIN"],
        status: "SUSPENDED",
      });

    expect(update.status).toBe(200);
    expect(update.body.data.profile.fullName).toBe(`Updated ${code}`);
    expect(update.body.data.profile.phoneNumber).toBe("+251900000000");

    const after = await prisma.user.findUniqueOrThrow({ where: { id: accounts[code].id } });
    expect(after.universityId).toBe(before.universityId);
    expect(after.status).toBe("ACTIVE");
    expect(after.email).toBe(before.email);
    const roleCount = await prisma.userRole.count({
      where: { userId: after.id, role: { code: "SYSTEM_ADMIN" } },
    });
    expect(code === "SYSTEM_ADMIN" ? roleCount : 0).toBe(code === "SYSTEM_ADMIN" ? 1 : 0);
  });

  it("lets only the administrator edit their own email", async () => {
    const studentAttempt = await request(app)
      .patch("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${accounts.STUDENT.token}`)
      .send({ email: `blocked.${stamp}@inu.edu.et` });
    expect(studentAttempt.status).toBe(403);
    expect(studentAttempt.body.error.code).toBe("EMAIL_EDIT_FORBIDDEN");

    const adminBefore = await prisma.user.findUniqueOrThrow({
      where: { id: accounts.SYSTEM_ADMIN.id },
    });
    const newEmail = `admin.renamed.${stamp}@inu.edu.et`;

    const adminUpdate = await request(app)
      .patch("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${accounts.SYSTEM_ADMIN.token}`)
      .send({ email: newEmail.toUpperCase() });
    expect(adminUpdate.status).toBe(200);
    expect(adminUpdate.body.data.profile.email).toBe(newEmail);

    const adminAfter = await prisma.user.findUniqueOrThrow({
      where: { id: accounts.SYSTEM_ADMIN.id },
    });
    expect(adminAfter.email).toBe(newEmail);
    // Everything except the email is preserved.
    expect(adminAfter.universityId).toBe(adminBefore.universityId);
    expect(adminAfter.passwordHash).toBe(adminBefore.passwordHash);
    expect(adminAfter.avatarStoredName).toBe(adminBefore.avatarStoredName);

    const duplicate = await request(app)
      .patch("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${accounts.SYSTEM_ADMIN.token}`)
      .send({ email: accounts.STUDENT.email });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("EMAIL_IN_USE");

    const oldLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: `profile.system_admin.${stamp}@inu.test`, password: PASSWORD });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: newEmail, password: PASSWORD });
    expect(newLogin.status).toBe(200);
  });

  it("requires authentication for profile and settings endpoints", async () => {    expect((await request(app).get("/api/v1/users/me/profile")).status).toBe(401);
    expect((await request(app).get("/api/v1/users/me/settings")).status).toBe(401);
    expect(
      (await request(app).patch("/api/v1/users/me/settings").send({ language: "en" })).status,
    ).toBe(401);
  });

  it("uploads, serves, replaces and removes a profile photo", async () => {
    const token = accounts.STUDENT.token;
    const upload = await request(app)
      .post("/api/v1/users/me/profile/avatar")
      .set("Authorization", `Bearer ${token}`)
      .attach("avatar", PNG, { filename: "me.png", contentType: "image/png" });

    expect(upload.status).toBe(201);
    expect(upload.body.data.profile.hasAvatar).toBe(true);
    const firstStored = (
      await prisma.user.findUniqueOrThrow({ where: { id: accounts.STUDENT.id } })
    ).avatarStoredName as string;

    const serve = await request(app)
      .get("/api/v1/users/me/profile/avatar")
      .set("Authorization", `Bearer ${token}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });
    expect(serve.status).toBe(200);
    expect((serve.body as Buffer).equals(PNG)).toBe(true);

    const replace = await request(app)
      .post("/api/v1/users/me/profile/avatar")
      .set("Authorization", `Bearer ${token}`)
      .attach("avatar", PNG, { filename: "new.png", contentType: "image/png" });
    expect(replace.status).toBe(201);
    const secondStored = (
      await prisma.user.findUniqueOrThrow({ where: { id: accounts.STUDENT.id } })
    ).avatarStoredName as string;
    expect(secondStored).not.toBe(firstStored);
    expect(fs.existsSync(path.join(UPLOAD_DIR, path.basename(firstStored)))).toBe(false);

    const remove = await request(app)
      .delete("/api/v1/users/me/profile/avatar")
      .set("Authorization", `Bearer ${token}`);
    expect(remove.status).toBe(200);
    expect(remove.body.data.profile.hasAvatar).toBe(false);
  });

  it("rejects non-image profile photos", async () => {
    const response = await request(app)
      .post("/api/v1/users/me/profile/avatar")
      .set("Authorization", `Bearer ${accounts.STUDENT.token}`)
      .attach("avatar", Buffer.from("MZ"), {
        filename: "malware.exe",
        contentType: "application/x-msdownload",
      });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("UNSUPPORTED_FILE_TYPE");
  });

  it("returns a user only their own profile", async () => {
    const asStudent = await request(app)
      .get("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${accounts.STUDENT.token}`);
    const asManagement = await request(app)
      .get("/api/v1/users/me/profile")
      .set("Authorization", `Bearer ${accounts.MANAGEMENT.token}`);
    expect(asStudent.body.data.profile.id).toBe(accounts.STUDENT.id);
    expect(asManagement.body.data.profile.id).toBe(accounts.MANAGEMENT.id);
  });

  it("reads default settings and persists preferences", async () => {
    const token = accounts.INSTRUCTOR.token;
    const defaults = await request(app)
      .get("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`);
    expect(defaults.status).toBe(200);
    expect(defaults.body.data.settings.language).toBe("en");
    expect(defaults.body.data.settings.notificationPreferences).toEqual({
      requestUpdates: true,
      assignments: true,
      announcements: true,
    });

    const update = await request(app)
      .patch("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`)
      .send({ notificationPreferences: { assignments: false, announcements: false } });
    expect(update.status).toBe(200);
    expect(update.body.data.settings.notificationPreferences).toEqual({
      requestUpdates: true,
      assignments: false,
      announcements: false,
    });

    const reloaded = await request(app)
      .get("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`);
    expect(reloaded.body.data.settings.notificationPreferences.assignments).toBe(false);

    // Preferences are per user, not global.
    const other = await request(app)
      .get("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${accounts.STUDENT.token}`);
    expect(other.body.data.settings.notificationPreferences.assignments).toBe(true);
  });

  it("rejects unsupported languages and empty updates", async () => {
    const token = accounts.STUDENT.token;
    const language = await request(app)
      .patch("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`)
      .send({ language: "fr" });
    expect(language.status).toBe(400);

    const empty = await request(app)
      .patch("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(empty.status).toBe(400);
  });

  it("honours disabled notification preferences at creation time", async () => {
    const token = accounts.TECHNICIAN.token;
    await request(app)
      .patch("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`)
      .send({ notificationPreferences: { requestUpdates: false, assignments: false } });

    const requestUpdate = await createNotification(prisma, {
      userId: accounts.TECHNICIAN.id,
      type: "REQUEST_STATUS_CHANGED",
      title: "Status changed",
      message: "Should not be stored",
    });
    const assignment = await createNotification(prisma, {
      userId: accounts.TECHNICIAN.id,
      type: "REQUEST_ASSIGNED",
      title: "New assignment",
      message: "Should not be stored",
    });
    expect(requestUpdate).toBeNull();
    expect(assignment).toBeNull();

    const stored = await prisma.notification.count({
      where: { userId: accounts.TECHNICIAN.id },
    });
    expect(stored).toBe(0);

    await request(app)
      .patch("/api/v1/users/me/settings")
      .set("Authorization", `Bearer ${token}`)
      .send({ notificationPreferences: { requestUpdates: true, assignments: true } });

    const allowed = await createNotification(prisma, {
      userId: accounts.TECHNICIAN.id,
      type: "REQUEST_ASSIGNED",
      title: "New assignment",
      message: "Stored now",
    });
    expect(allowed).not.toBeNull();
  });
});
