import fs from "node:fs";
import path from "node:path";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/config/db";
import { ALL_ROLE_CODES, type RoleCode } from "../../src/constants/roles";
import { UPLOAD_DIR } from "../../src/middleware/upload";
import { hashPassword } from "../../src/utils/password";

/**
 * Project 8 end-to-end workflow against a real PostgreSQL test database:
 * login -> service discovery -> submission -> assignment -> work ->
 * clarification -> resolution -> closure -> notifications -> reports.
 *
 * Runs only when TEST_DATABASE_URL points at a dedicated test database.
 */
const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeDb = hasTestDb ? describe : describe.skip;

const PASSWORD = "WorkflowPass1";
const stamp = Date.now().toString(36);
const email = (key: string) => `wf.${key}.${stamp}@inu.test`;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

// Supertest's parser signature uses superagent's Response type; the readable
// stream API is all this parser needs.
const binaryParser = (
  res: any,
  callback: (err: Error | null, body: Buffer) => void,
) => {  const chunks: Buffer[] = [];
  res.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
  res.on("end", () => callback(null, Buffer.concat(chunks)));
};

describeDb("Project 8 end-to-end workflow", () => {
  const app: Express = createApp();
  const users: Record<string, { id: string; token: string }> = {};
  let categoryId = "";
  let serviceId = "";
  let teamId = "";
  let requestId = "";
  let referenceNumber = "";
  let assignmentId = "";
  let clarificationId = "";
  let resolutionId = "";
  let attachmentId = "";

  const auth = (key: string) => ({ Authorization: `Bearer ${users[key].token}` });

  async function createUser(key: string, roles: RoleCode[]) {
    const user = await prisma.user.create({
      data: {
        email: email(key),
        fullName: `Workflow ${key}`,
        passwordHash: await hashPassword(PASSWORD),
        status: "ACTIVE",
        isEmailVerified: true,
      },
    });
    for (const code of roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code } });
      await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    }
    users[key] = { id: user.id, token: "" };
  }

  async function loginAll() {
    for (const key of Object.keys(users)) {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: email(key), password: PASSWORD });
      expect(response.status, `login for ${key}`).toBe(200);
      users[key].token = response.body.data.token;
    }
  }

  beforeAll(async () => {
    if (!/test/i.test(process.env.TEST_DATABASE_URL ?? "")) {
      throw new Error("Refusing to run workflow tests: TEST_DATABASE_URL must contain 'test'");
    }

    for (const code of ALL_ROLE_CODES) {
      await prisma.role.upsert({
        where: { code },
        update: {},
        create: { code, name: code, description: `Test role ${code}` },
      });
    }

    await createUser("requester", ["STUDENT"]);
    await createUser("other", ["STUDENT"]);
    await createUser("coordinator", ["COORDINATOR"]);
    await createUser("technician", ["TECHNICIAN"]);
    await createUser("supervisor", ["SUPERVISOR"]);
    await createUser("admin", ["SYSTEM_ADMIN"]);

    const category = await prisma.serviceCategory.create({
      data: { code: `WF_${stamp.toUpperCase()}`, name: `Workflow Electrical ${stamp}`, description: "E2E category" },
    });
    categoryId = category.id;

    const service = await prisma.service.create({
      data: { categoryId, name: `Socket repair ${stamp}`, description: "E2E service", sortOrder: 1 },
    });
    serviceId = service.id;

    const team = await prisma.serviceTeam.create({
      data: { name: `Workflow Electrical Team ${stamp}`, categoryId },
    });
    teamId = team.id;

    await prisma.serviceTeamMembership.create({
      data: { serviceTeamId: teamId, technicianId: users.technician.id },
    });

    await loginAll();
  });

  afterAll(async () => {
    const userIds = Object.values(users).map((user) => user.id);
    try {
      if (requestId) {
        const attachments = await prisma.attachment.findMany({
          where: { requestId },
          select: { storedName: true },
        });
        for (const attachment of attachments) {
          fs.rmSync(path.join(UPLOAD_DIR, path.basename(attachment.storedName)), { force: true });
        }
        await prisma.notification.deleteMany({ where: { OR: [{ requestId }, { userId: { in: userIds } }] } });
        await prisma.attachment.deleteMany({ where: { requestId } });
        await prisma.statusHistory.deleteMany({ where: { requestId } });
        await prisma.workUpdate.deleteMany({ where: { requestId } });
        await prisma.clarification.deleteMany({ where: { requestId } });
        await prisma.resolution.deleteMany({ where: { requestId } });
        await prisma.assignment.deleteMany({ where: { requestId } });
        await prisma.serviceRequest.deleteMany({ where: { id: requestId } });
      }
      if (teamId) {
        await prisma.serviceTeamMembership.deleteMany({ where: { serviceTeamId: teamId } });
        await prisma.serviceTeam.deleteMany({ where: { id: teamId } });
      }
      if (serviceId) await prisma.service.deleteMany({ where: { id: serviceId } });
      if (categoryId) await prisma.serviceCategory.deleteMany({ where: { id: categoryId } });
      if (userIds.length > 0) {
        await prisma.auditLog.deleteMany({
          where: {
            OR: [
              { actorUserId: { in: userIds } },
              { targetUserId: { in: userIds } },
              ...(requestId ? [{ entityId: requestId }] : []),
            ],
          },
        });
        await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it("authenticates every workflow role and rejects bad credentials", async () => {
    for (const key of Object.keys(users)) {
      expect(users[key].token, `${key} token`).toEqual(expect.any(String));
    }

    const bad = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: email("requester"), password: "WrongPass1" });
    expect(bad.status).toBe(401);

    const anonymous = await request(app).get("/api/v1/requests");
    expect(anonymous.status).toBe(401);
  });

  it("enforces role-based access to administrative endpoints", async () => {
    const denied = await request(app).get("/api/v1/admin/reports").set(auth("requester"));
    expect(denied.status).toBe(403);

    const allowed = await request(app).get("/api/v1/admin/reports").set(auth("admin"));
    expect(allowed.status).toBe(200);
  });

  it("discovers service categories and services", async () => {
    const categories = await request(app).get("/api/v1/catalog/categories").set(auth("requester"));
    expect(categories.status).toBe(200);
    expect(categories.body.data.categories.map((entry: { id: string }) => entry.id)).toContain(categoryId);

    const services = await request(app)
      .get("/api/v1/catalog/services")
      .query({ categoryId })
      .set(auth("requester"));
    expect(services.status).toBe(200);
    expect(services.body.data.services.map((entry: { id: string }) => entry.id)).toContain(serviceId);
  });

  it("lets an administrator manage the service catalog", async () => {
    const list = await request(app).get("/api/v1/admin/services").set(auth("admin"));
    expect(list.status).toBe(200);
    expect(list.body.data.services.map((entry: { id: string }) => entry.id)).toContain(serviceId);

    const create = await request(app)
      .post("/api/v1/admin/services")
      .set(auth("admin"))
      .send({ categoryId, name: `API-created service ${stamp}`, description: "Created by the E2E test", sortOrder: 3 });
    expect(create.status).toBe(201);
    const createdId = create.body.data.service.id;

    const deactivate = await request(app)
      .patch(`/api/v1/admin/services/${createdId}`)
      .set(auth("admin"))
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.service.isActive).toBe(false);

    const catalog = await request(app)
      .get("/api/v1/catalog/services")
      .query({ categoryId })
      .set(auth("requester"));
    expect(catalog.body.data.services.map((entry: { id: string }) => entry.id)).not.toContain(createdId);

    const requesterDenied = await request(app).get("/api/v1/admin/services").set(auth("requester"));
    expect(requesterDenied.status).toBe(403);
  });

  it("submits a request with description, priority, service and a unique reference", async () => {
    const create = await request(app).post("/api/v1/requests").set(auth("requester")).send({
      categoryId,
      serviceId,
      title: "Broken power socket in Block A",
      description: "The socket near the door sparks when used.",
      locationText: "Block A, room 204",
      priority: "HIGH",
    });

    expect(create.status).toBe(201);
    requestId = create.body.data.request.id;
    referenceNumber = create.body.data.request.referenceNumber;

    expect(referenceNumber).toMatch(/^INU-/);
    expect(create.body.data.request.status).toBe("SUBMITTED");
    expect(create.body.data.request.priority).toBe("HIGH");
    expect(create.body.data.request.service.id).toBe(serviceId);

    const invalid = await request(app).post("/api/v1/requests").set(auth("requester")).send({
      categoryId: "not-a-uuid",
      title: "x",
      description: "x",
      locationText: "x",
    });
    expect(invalid.status).toBe(400);
  });

  it("tracks and searches the requester's own requests by status, category, text and date", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const cases: Array<Record<string, string>> = [
      { status: "SUBMITTED" },
      { categoryId },
      { q: referenceNumber },
      { from: today, to: today },
    ];

    for (const query of cases) {
      const response = await request(app).get("/api/v1/requests").query(query).set(auth("requester"));
      expect(response.status).toBe(200);
      expect(response.body.data.items.map((item: { id: string }) => item.id)).toContain(requestId);
    }

    const empty = await request(app)
      .get("/api/v1/requests")
      .query({ q: "no-such-reference-xyz" })
      .set(auth("requester"));
    expect(empty.body.data.items).toHaveLength(0);
  });

  it("prevents other users from reading the request", async () => {
    const detail = await request(app).get(`/api/v1/requests/${requestId}`).set(auth("other"));
    expect(detail.status).toBe(403);

    const list = await request(app).get("/api/v1/requests").set(auth("other"));
    expect(list.body.data.items.map((item: { id: string }) => item.id)).not.toContain(requestId);
  });

  it("uploads, lists, downloads and validates attachments", async () => {
    const upload = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set(auth("requester"))
      .attach("files", PNG, { filename: "evidence.png", contentType: "image/png" });
    expect(upload.status).toBe(201);
    attachmentId = upload.body.data.attachments[0].id;

    const list = await request(app)
      .get(`/api/v1/requests/${requestId}/attachments`)
      .set(auth("requester"));
    expect(list.body.data.attachments).toHaveLength(1);
    expect(list.body.data.attachments[0].originalName).toBe("evidence.png");

    const download = await request(app)
      .get(`/api/v1/requests/${requestId}/attachments/${attachmentId}/download`)
      .set(auth("requester"))
      .buffer(true)
      .parse(binaryParser);
    expect(download.status).toBe(200);
    expect(Buffer.isBuffer(download.body)).toBe(true);
    expect((download.body as Buffer).equals(PNG)).toBe(true);

    const foreignDownload = await request(app)
      .get(`/api/v1/requests/${requestId}/attachments/${attachmentId}/download`)
      .set(auth("other"));
    expect(foreignDownload.status).toBe(403);

    const foreignUpload = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set(auth("other"))
      .attach("files", PNG, { filename: "evidence.png", contentType: "image/png" });
    expect(foreignUpload.status).toBe(403);

    const badType = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set(auth("requester"))
      .attach("files", Buffer.from("MZ"), {
        filename: "malware.exe",
        contentType: "application/x-msdownload",
      });
    expect(badType.status).toBe(400);
  });

  it("lets the coordinator review and assign the request", async () => {
    const review = await request(app)
      .patch(`/api/v1/requests/${requestId}`)
      .set(auth("coordinator"))
      .send({ status: "UNDER_REVIEW", note: "Reviewed by the service desk" });
    expect(review.status).toBe(200);

    const assign = await request(app)
      .post(`/api/v1/requests/${requestId}/assignments`)
      .set(auth("coordinator"))
      .send({
        serviceTeamId: teamId,
        assignedToUserId: users.technician.id,
        assignmentNote: "Please inspect the socket",
      });
    expect(assign.status).toBe(201);
    assignmentId = assign.body.data.assignment.id;

    const detail = await request(app).get(`/api/v1/requests/${requestId}`).set(auth("coordinator"));
    expect(detail.body.data.request.status).toBe("ASSIGNED");
    expect(detail.body.data.request.currentAssigneeId).toBe(users.technician.id);

    const technicianNotifications = await request(app)
      .get("/api/v1/notifications")
      .query({ pageSize: 50 })
      .set(auth("technician"));
    expect(
      technicianNotifications.body.data.items.some(
        (entry: { title: string }) => entry.title === "New work assigned",
      ),
    ).toBe(true);
  });

  it("lets the assigned technician accept the work and record progress", async () => {
    const mine = await request(app).get("/api/v1/assignments/my").set(auth("technician"));
    expect(mine.body.data.assignments.map((entry: { id: string }) => entry.id)).toContain(assignmentId);

    const accept = await request(app)
      .patch(`/api/v1/assignments/${assignmentId}/accept`)
      .set(auth("technician"));
    expect(accept.status).toBe(200);

    const work = await request(app)
      .post(`/api/v1/requests/${requestId}/work-updates`)
      .set(auth("technician"))
      .send({ note: "Replaced the socket and tested it.", progressStatus: "IN_PROGRESS", timeSpentMinutes: 30 });
    expect(work.status).toBe(201);

    const detail = await request(app).get(`/api/v1/requests/${requestId}`).set(auth("requester"));
    expect(detail.body.data.request.status).toBe("IN_PROGRESS");
  });

  it("handles a clarification round trip between technician and requester", async () => {
    const clarify = await request(app)
      .post(`/api/v1/requests/${requestId}/clarifications`)
      .set(auth("technician"))
      .send({ question: "Can you confirm the exact room number?" });
    expect(clarify.status).toBe(201);
    clarificationId = clarify.body.data.clarification.id;

    const awaiting = await request(app).get(`/api/v1/requests/${requestId}`).set(auth("requester"));
    expect(awaiting.body.data.request.status).toBe("AWAITING_INFORMATION");

    const respond = await request(app)
      .post(`/api/v1/clarifications/${clarificationId}/respond`)
      .set(auth("requester"))
      .send({ response: "It is room 204 in Block A." });
    expect(respond.status).toBe(200);

    const resumed = await request(app).get(`/api/v1/requests/${requestId}`).set(auth("requester"));
    expect(resumed.body.data.request.status).toBe("IN_PROGRESS");
  });

  it("submits, approves a resolution and closes the request", async () => {
    const resolution = await request(app)
      .post(`/api/v1/requests/${requestId}/resolutions`)
      .set(auth("technician"))
      .send({
        problemIdentified: "Damaged wall socket",
        workCompleted: "Socket replaced and tested",
        outcome: "Power restored safely",
      });
    expect(resolution.status).toBe(201);
    resolutionId = resolution.body.data.resolution.id;

    const approve = await request(app)
      .post(`/api/v1/resolutions/${resolutionId}/approve`)
      .set(auth("coordinator"));
    expect(approve.status).toBe(200);

    const close = await request(app)
      .post(`/api/v1/requests/${requestId}/close`)
      .set(auth("supervisor"))
      .send({ closureNote: "Verified on site" });
    expect(close.status).toBe(200);
    expect(close.body.data.request.status).toBe("CLOSED");
  });

  it("keeps the requester informed through in-app notifications", async () => {
    const notifications = await request(app)
      .get("/api/v1/notifications")
      .query({ pageSize: 50 })
      .set(auth("requester"));
    expect(notifications.status).toBe(200);

    const titles = notifications.body.data.items.map((entry: { title: string }) => entry.title);
    expect(titles).toContain("Service request received");
    expect(titles).toContain("Request closed");
    expect(notifications.body.data.unreadCount).toBeGreaterThan(0);

    const markAll = await request(app)
      .patch("/api/v1/notifications/read-all")
      .set(auth("requester"));
    expect(markAll.status).toBe(200);

    const unread = await request(app)
      .get("/api/v1/notifications/unread-count")
      .set(auth("requester"));
    expect(unread.body.data.unreadCount).toBe(0);
  });

  it("exposes the full progress history of the request", async () => {
    const history = await request(app)
      .get(`/api/v1/requests/${requestId}/work-history`)
      .set(auth("requester"));
    expect(history.status).toBe(200);

    const types = new Set(history.body.data.timeline.map((entry: { type: string }) => entry.type));
    for (const expected of ["STATUS_CHANGED", "ASSIGNMENT", "WORK_UPDATE", "CLARIFICATION", "RESOLUTION"]) {
      expect(types.has(expected), `history contains ${expected}`).toBe(true);
    }
  });

  it("produces administrative reports from actual database records", async () => {
    const adminReport = await request(app).get("/api/v1/admin/reports").set(auth("admin"));
    expect(adminReport.status).toBe(200);
    expect(adminReport.body.data.metrics.totalRequests).toBeGreaterThanOrEqual(1);

    const closed = adminReport.body.data.byStatus.find(
      (entry: { status: string }) => entry.status === "CLOSED",
    );
    expect(closed?.count).toBeGreaterThanOrEqual(1);

    const category = adminReport.body.data.byCategory.find(
      (entry: { id: string }) => entry.id === categoryId,
    );
    expect(category?.total).toBeGreaterThanOrEqual(1);

    const overview = await request(app).get("/api/v1/reports/overview").set(auth("supervisor"));
    expect(overview.status).toBe(200);
    expect(overview.body.data.summary.totalRequests).toBeGreaterThanOrEqual(1);

    const forbidden = await request(app).get("/api/v1/reports/overview").set(auth("requester"));
    expect(forbidden.status).toBe(403);
  });

  it("exposes the redesigned request-table fields to administrators", async () => {
    const list = await request(app)
      .get("/api/v1/admin/requests")
      .query({ pageSize: 100 })
      .set(auth("admin"));
    expect(list.status).toBe(200);

    const item = list.body.data.items.find((entry: { id: string }) => entry.id === requestId);
    expect(item).toBeTruthy();
    expect(item.referenceNumber).toEqual(expect.any(String));
    expect(item.category?.name).toEqual(expect.any(String));
    expect(item.status).toBe("CLOSED");
    expect(item.currentTeam?.name).toEqual(expect.any(String));
    expect(item.submittedAt).toEqual(expect.any(String));
    expect(item.closedAt).toEqual(expect.any(String));

    // Enriched assignment information: only the ACTIVE assignment is returned.
    // Once a request is closed its assignment is completed, so the list is empty.
    expect(item.assignments).toHaveLength(0);
    expect(list.body.data.items.filter((entry: { id: string }) => entry.id === requestId)).toHaveLength(1);
  });

  it("rejects unauthorized workflow actions", async () => {
    const requesterAssign = await request(app)
      .post(`/api/v1/requests/${requestId}/assignments`)
      .set(auth("requester"))
      .send({ serviceTeamId: teamId, assignedToUserId: users.technician.id });
    expect(requesterAssign.status).toBe(403);

    const otherApproves = await request(app)
      .post(`/api/v1/resolutions/${resolutionId}/approve`)
      .set(auth("technician"));
    expect(otherApproves.status).toBe(403);
  });
});
