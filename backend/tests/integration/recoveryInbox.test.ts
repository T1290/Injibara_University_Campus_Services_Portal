import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/db";
import { hashPassword } from "../../src/utils/password";

// The reset email itself is covered elsewhere; here it must not hit the network.
vi.mock("../../src/services/email.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/email.service")>();
  return {
    ...actual,
    sendPasswordResetEmail: vi.fn(async () => ({ delivered: false, reason: "CONSOLE_MODE" as const })),
  };
});

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeDb = hasTestDb ? describe : describe.skip;

const PASSWORD = "InboxPass1";
const stamp = Date.now().toString(36);

describeDb("password recovery inbox", () => {
  const app = createApp();
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const emails: Record<string, string> = {
    admin: `inbox.admin.${stamp}@inu.edu.et`,
    student: `inbox.student.${stamp}@inu.edu.et`,
    technician: `inbox.tech.${stamp}@inu.edu.et`,
  };
  const message = "I cannot sign in after changing my phone number. Please help me regain access.";

  async function createUser(key: string, roleCode: string, extra: Record<string, unknown> = {}) {
    const user = await prisma.user.create({
      data: {
        email: emails[key],
        fullName: `Inbox ${key}`,
        universityId: `INBOX-${key}-${stamp}`,
        passwordHash: await hashPassword(PASSWORD),
        status: "ACTIVE",
        ...extra,
      },
    });
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    ids[key] = user.id;

    const login = await request(app).post("/api/v1/auth/login").send({ email: emails[key], password: PASSWORD });
    expect(login.status, `login ${key}`).toBe(200);
    tokens[key] = login.body.data.token;
  }

  const auth = (key: string) => ({ Authorization: `Bearer ${tokens[key]}` });

  beforeAll(async () => {
    if (!/test/i.test(process.env.TEST_DATABASE_URL ?? "")) {
      throw new Error("Refusing to run inbox tests: TEST_DATABASE_URL must contain 'test'");
    }
    for (const code of ["SYSTEM_ADMIN", "STUDENT", "TECHNICIAN"]) {
      await prisma.role.upsert({
        where: { code },
        update: {},
        create: { code, name: code, description: `Test role ${code}` },
      });
    }
    await createUser("admin", "SYSTEM_ADMIN");
    await createUser("student", "STUDENT");
    await createUser("technician", "TECHNICIAN");
  });

  afterAll(async () => {
    const userIds = Object.values(ids);
    if (userIds.length > 0) {
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.passwordRecoveryRequest.deleteMany({ where: { requesterUserId: { in: userIds } } });
      await prisma.passwordResetToken.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorUserId: { in: userIds } }, { targetUserId: { in: userIds } }] },
      });
      await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  it("persists the submitted message and notifies the SYSTEM_ADMIN", async () => {
    const response = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: emails.student, message });
    expect(response.status).toBe(200);
    expect(response.body.data.message).toBe("If an active account matches, a reset link has been sent.");

    const stored = await prisma.passwordRecoveryRequest.findFirstOrThrow({
      where: { requesterUserId: ids.student },
    });
    expect(stored.status).toBe("PENDING");
    expect(stored.message).toBe(message);
    expect(stored.submittedIdentifier).toBe(emails.student);
    expect(stored.notificationId).toBeTruthy();

    const notifications = await prisma.notification.findMany({
      where: { userId: ids.admin, type: "PASSWORD_RECOVERY_REQUESTED" },
    });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].isRead).toBe(false);
    expect(notifications[0].message).toContain("Inbox student");
    expect(notifications[0].message).toContain(`INBOX-student-${stamp}`);
    const payload = notifications[0].payload as Record<string, unknown>;
    expect(payload.recoveryRequestId).toBe(stored.id);
    expect(payload.url).toBe("/workspace/password-recovery");

    const bell = await request(app).get("/api/v1/notifications").set(auth("admin"));
    expect(bell.body.data.unreadCount).toBeGreaterThanOrEqual(1);
  });

  it("does not create a duplicate request or notification for repeated submissions", async () => {
    await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: emails.student, message: `${message} (follow-up)` });

    const requests = await prisma.passwordRecoveryRequest.count({
      where: { requesterUserId: ids.student },
    });
    const notifications = await prisma.notification.count({
      where: { userId: ids.admin, type: "PASSWORD_RECOVERY_REQUESTED" },
    });
    expect(requests).toBe(1);
    expect(notifications).toBe(1);

    const stored = await prisma.passwordRecoveryRequest.findFirstOrThrow({
      where: { requesterUserId: ids.student },
    });
    expect(stored.message).toContain("follow-up");
  });

  it("does not record a request for unknown accounts", async () => {
    const before = await prisma.passwordRecoveryRequest.count();
    const response = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: `nobody.${stamp}@inu.edu.et`, message: "Unknown sender" });
    expect(response.status).toBe(200);
    expect(await prisma.passwordRecoveryRequest.count()).toBe(before);
  });

  it("lets the administrator read the complete message and account details", async () => {
    const list = await request(app)
      .get("/api/v1/admin/password-recovery-requests")
      .set(auth("admin"));
    expect(list.status).toBe(200);
    const entry = list.body.data.items.find(
      (item: { requester?: { id: string } }) => item.requester?.id === ids.student,
    );
    expect(entry).toBeTruthy();

    const detail = await request(app)
      .get(`/api/v1/admin/password-recovery-requests/${entry.id}`)
      .set(auth("admin"));
    expect(detail.status).toBe(200);
    const recoveryRequest = detail.body.data.recoveryRequest;
    expect(recoveryRequest.message).toContain("follow-up");
    expect(recoveryRequest.requester.email).toBe(emails.student);
    expect(recoveryRequest.requester.universityId).toBe(`INBOX-student-${stamp}`);
    expect(recoveryRequest.status).toBe("PENDING");
  });

  it("keeps the request open when its notification is marked as read", async () => {
    const notification = await prisma.notification.findFirstOrThrow({
      where: { userId: ids.admin, type: "PASSWORD_RECOVERY_REQUESTED" },
    });

    const markRead = await request(app)
      .patch(`/api/v1/notifications/${notification.id}/read`)
      .set(auth("admin"));
    expect(markRead.status).toBe(200);

    const after = await prisma.passwordRecoveryRequest.findFirstOrThrow({
      where: { requesterUserId: ids.student },
    });
    expect(after.status).toBe("PENDING");
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: notification.id } })).isRead).toBe(true);
  });

  it("tracks processing status with an audit trail and rejects invalid transitions", async () => {
    const stored = await prisma.passwordRecoveryRequest.findFirstOrThrow({
      where: { requesterUserId: ids.student },
    });

    const review = await request(app)
      .patch(`/api/v1/admin/password-recovery-requests/${stored.id}`)
      .set(auth("admin"))
      .send({ status: "UNDER_REVIEW", note: "Contacted the student by phone." });
    expect(review.status).toBe(200);
    expect(review.body.data.recoveryRequest.status).toBe("UNDER_REVIEW");
    expect(review.body.data.recoveryRequest.handledBy.id).toBe(ids.admin);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: stored.id, action: "PASSWORD_RECOVERY_REQUEST_UPDATED" },
    });
    expect(audit).toBeTruthy();
    expect(JSON.stringify(audit)).not.toMatch(/INBOX-student|InboxPass1/);

    const complete = await request(app)
      .patch(`/api/v1/admin/password-recovery-requests/${stored.id}`)
      .set(auth("admin"))
      .send({ status: "COMPLETED" });
    expect(complete.status).toBe(200);

    const invalid = await request(app)
      .patch(`/api/v1/admin/password-recovery-requests/${stored.id}`)
      .set(auth("admin"))
      .send({ status: "APPROVED" });
    expect(invalid.status).toBe(409);
    expect(invalid.body.error.code).toBe("INVALID_RECOVERY_STATUS_TRANSITION");
  });

  it("restricts recovery details to administrators", async () => {
    const stored = await prisma.passwordRecoveryRequest.findFirstOrThrow({
      where: { requesterUserId: ids.student },
    });

    const list = await request(app)
      .get("/api/v1/admin/password-recovery-requests")
      .set(auth("technician"));
    expect(list.status).toBe(403);

    const detail = await request(app)
      .get(`/api/v1/admin/password-recovery-requests/${stored.id}`)
      .set(auth("technician"));
    expect(detail.status).toBe(403);

    const anonymous = await request(app).get("/api/v1/admin/password-recovery-requests");
    expect(anonymous.status).toBe(401);
  });
});
