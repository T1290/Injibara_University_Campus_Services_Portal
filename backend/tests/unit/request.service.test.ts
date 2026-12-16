import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/repositories/request.repository", () => ({
  requestRepository: {
    runInTransaction: vi.fn(),
    create: vi.fn(),
    findDetailById: vi.fn(),
    findAccessContextById: vi.fn(),
    update: vi.fn(),
    createStatusHistory: vi.fn(),
    countActiveAssignments: vi.fn(),
    list: vi.fn(),
    count: vi.fn(),
    listStatusHistoryForTimeline: vi.fn(),
    listAssignmentsForTimeline: vi.fn(),
    listWorkUpdatesForTimeline: vi.fn(),
  },
}));

vi.mock("../../src/repositories/catalog.repository", () => ({
  catalogRepository: {
    findCategoryById: vi.fn(),
    findLocationById: vi.fn(),
  },
}));

vi.mock("../../src/services/audit.service", () => ({
  recordAudit: vi.fn(),
}));

vi.mock("../../src/services/notification.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/notification.service")>();
  return { ...actual, createNotification: vi.fn(), notifyRoleHolders: vi.fn() };
});

import { requestRepository } from "../../src/repositories/request.repository";
import { catalogRepository } from "../../src/repositories/catalog.repository";
import { recordAudit } from "../../src/services/audit.service";
import {
  createNotification,
  notifyRoleHolders,
} from "../../src/services/notification.service";
import {
  cancelRequest,
  createRequest,
  getRequestById,
  getRequestHistory,
  listRequests,
  updateRequest,
  type RequestSubject,
} from "../../src/services/request.service";
import { listRequestsQuerySchema } from "../../src/validators/request.validator";

const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const categoryId = "11111111-1111-4111-8111-111111111111";
const locationId = "22222222-2222-4222-8222-222222222222";
const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

const subjects: Record<string, RequestSubject> = {
  student: { userId: "student-1", roles: ["STUDENT"] },
  otherStudent: { userId: "student-2", roles: ["STUDENT"] },
  instructor: { userId: "instructor-1", roles: ["INSTRUCTOR"] },
  adminStaff: { userId: "admin-staff-1", roles: ["ADMIN_STAFF"] },
  coordinator: { userId: "coordinator-1", roles: ["COORDINATOR"] },
  technician: { userId: "technician-1", roles: ["TECHNICIAN"] },
  otherTechnician: { userId: "technician-2", roles: ["TECHNICIAN"] },
  supervisor: { userId: "supervisor-1", roles: ["SUPERVISOR"] },
  management: { userId: "management-1", roles: ["MANAGEMENT"] },
  systemAdmin: { userId: "system-admin-1", roles: ["SYSTEM_ADMIN"] },
};

function accessContext(overrides: Record<string, unknown> = {}) {
  return {
    id: requestId,
    requesterId: "student-1",
    status: "SUBMITTED",
    priority: "MEDIUM",
    firstResponseAt: null,
    currentAssigneeId: null,
    assignments: [],
    ...overrides,
  };
}

const createPayload = {
  categoryId,
  title: "Water leak",
  description: "Water is leaking beneath the laboratory sink.",
  locationText: "Science Block A, Room 204",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requestRepository.runInTransaction).mockImplementation(
    ((work: (tx: unknown) => Promise<unknown>) => work({})) as never,
  );
});

describe("createRequest", () => {
  it("creates a request for the authenticated requester with audit and status history", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: true } as never);
    const created = { id: requestId, referenceNumber: "INU-2026-000001" };
    vi.mocked(requestRepository.create).mockResolvedValue(created as never);

    const result = await createRequest(subjects.student, createPayload, meta);

    expect(result).toBe(created);
    expect(requestRepository.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        referenceNumber: expect.stringMatching(/^INU-\d{4}-\d{6}$/),
        status: "SUBMITTED",
        requester: { connect: { id: "student-1" } },
        category: { connect: { id: categoryId } },
      }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ requestId, fromStatus: null, toStatus: "SUBMITTED", changedByUserId: "student-1" }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_SUBMITTED", actorUserId: "student-1" }),
    );
    expect(notifyRoleHolders).toHaveBeenCalledWith(
      {},
      ["COORDINATOR"],
      expect.any(Function),
      { excludeUserIds: ["student-1"] },
    );
  });

  it("connects an optional campus location", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: true } as never);
    vi.mocked(catalogRepository.findLocationById).mockResolvedValue({ id: locationId, isActive: true } as never);
    vi.mocked(requestRepository.create).mockResolvedValue({ id: requestId } as never);

    await createRequest(subjects.student, { ...createPayload, campusLocationId: locationId }, meta);

    expect(requestRepository.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ campusLocation: { connect: { id: locationId } } }),
    );
  });

  it.each(["COORDINATOR", "TECHNICIAN", "SUPERVISOR", "MANAGEMENT", "SYSTEM_ADMIN"] as const)(
    "rejects %s accounts without request:create",
    async (role) => {
      const subject = Object.values(subjects).find((entry) => entry.roles.includes(role))!;
      await expect(createRequest(subject, createPayload, meta)).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(catalogRepository.findCategoryById).not.toHaveBeenCalled();
    },
  );

  it("rejects a missing or inactive category", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue(null);
    await expect(createRequest(subjects.student, createPayload, meta)).rejects.toMatchObject({
      code: "INVALID_CATEGORY",
    });

    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: false } as never);
    await expect(createRequest(subjects.student, createPayload, meta)).rejects.toMatchObject({
      code: "INVALID_CATEGORY",
    });
    expect(requestRepository.runInTransaction).not.toHaveBeenCalled();
  });

  it("rejects a missing or inactive campus location", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: true } as never);
    vi.mocked(catalogRepository.findLocationById).mockResolvedValue({ id: locationId, isActive: false } as never);

    await expect(
      createRequest(subjects.student, { ...createPayload, campusLocationId: locationId }, meta),
    ).rejects.toMatchObject({ code: "INVALID_LOCATION" });
  });

  it("retries when the generated reference collides", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: true } as never);
    const collision = Object.assign(new Error("unique"), {
      code: "P2002",
      meta: { target: ["reference_number"] },
    });
    vi.mocked(requestRepository.create)
      .mockRejectedValueOnce(collision as never)
      .mockResolvedValueOnce({ id: requestId } as never);

    await expect(createRequest(subjects.student, createPayload, meta)).resolves.toEqual({
      id: requestId,
    });
    expect(requestRepository.runInTransaction).toHaveBeenCalledTimes(2);
    expect(requestRepository.create).toHaveBeenCalledTimes(2);
  });

  it("does not notify coordinators when request creation fails", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: true } as never);
    vi.mocked(requestRepository.create).mockRejectedValue(new Error("db down"));

    await expect(createRequest(subjects.student, createPayload, meta)).rejects.toThrow("db down");
    expect(notifyRoleHolders).not.toHaveBeenCalled();
  });

  it("does not retry unrelated unique conflicts", async () => {
    vi.mocked(catalogRepository.findCategoryById).mockResolvedValue({ id: categoryId, isActive: true } as never);
    const emailConflict = Object.assign(new Error("unique"), {
      code: "P2002",
      meta: { target: ["email"] },
    });
    vi.mocked(requestRepository.create).mockRejectedValue(emailConflict as never);

    await expect(createRequest(subjects.student, createPayload, meta)).rejects.toBe(emailConflict);
    expect(requestRepository.runInTransaction).toHaveBeenCalledTimes(1);
  });
});

describe("listRequests", () => {
  beforeEach(() => {
    vi.mocked(requestRepository.list).mockResolvedValue([] as never);
    vi.mocked(requestRepository.count).mockResolvedValue(0);
  });

  it("scopes requester roles to their own requests", async () => {
    const result = await listRequests(subjects.student, listRequestsQuerySchema.parse({}));

    expect(result).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    });
    expect(requestRepository.list).toHaveBeenCalledWith(
      { AND: [{ requesterId: "student-1" }, {}] },
      0,
      20,
      undefined,
    );
  });

  it("applies own-request scope to every requester role", async () => {
    for (const subject of [subjects.student, subjects.instructor, subjects.adminStaff]) {
      await listRequests(subject, listRequestsQuerySchema.parse({}));
      expect(requestRepository.list).toHaveBeenLastCalledWith(
        { AND: [{ requesterId: subject.userId }, {}] },
        0,
        20,
        undefined,
      );
    }
  });

  it("gives coordinators, supervisors and administrators full read scope", async () => {
    for (const subject of [subjects.coordinator, subjects.supervisor, subjects.systemAdmin]) {
      await listRequests(subject, listRequestsQuerySchema.parse({}));
      expect(requestRepository.list).toHaveBeenLastCalledWith(
        { AND: [{}, {}] },
        0,
        20,
        undefined,
      );
    }
  });

  it("scopes technicians to assigned requests", async () => {
    await listRequests(subjects.technician, listRequestsQuerySchema.parse({}));

    expect(requestRepository.list).toHaveBeenCalledWith(
      {
        AND: [
          {
            OR: [
              { currentAssigneeId: "technician-1" },
              {
                assignments: {
                  some: { assignedToUserId: "technician-1", status: "ACTIVE" },
                },
              },
            ],
          },
          {},
        ],
      },
      0,
      20,
      undefined,
    );
  });

  it("denies management accounts", async () => {
    await expect(
      listRequests(subjects.management, listRequestsQuerySchema.parse({})),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(requestRepository.list).not.toHaveBeenCalled();
  });

  it("applies filters, pagination and sort", async () => {
    const query = listRequestsQuerySchema.parse({
      page: "3",
      pageSize: "10",
      status: "IN_PROGRESS",
      priority: "HIGH",
      categoryId,
      campusLocationId: locationId,
      from: "2026-01-01",
      to: "2026-01-31",
      q: "leak",
      sort: "oldest",
    });

    await listRequests(subjects.coordinator, query);

    const where = vi.mocked(requestRepository.list).mock.calls[0][0] as {
      AND: [unknown, Record<string, never>];
    };
    const filter = where.AND[1] as unknown as Record<string, never>;
    expect(filter).toMatchObject({
      status: "IN_PROGRESS",
      priority: "HIGH",
      categoryId,
      campusLocationId: locationId,
    });
    expect((filter.submittedAt as { gte: Date }).gte).toBeInstanceOf(Date);
    expect((filter.submittedAt as { lte: Date }).lte.getUTCHours()).toBe(23);
    expect(filter.OR).toHaveLength(3);
    expect(requestRepository.list).toHaveBeenCalledWith(expect.anything(), 20, 10, "oldest");
  });

  it("propagates repository errors", async () => {
    vi.mocked(requestRepository.list).mockRejectedValue(new Error("db down"));
    await expect(
      listRequests(subjects.coordinator, listRequestsQuerySchema.parse({})),
    ).rejects.toThrow("db down");
  });
});

describe("getRequestById", () => {
  beforeEach(() => {
    vi.mocked(requestRepository.findDetailById).mockResolvedValue({ id: requestId } as never);
  });

  it("allows the owner to read their request", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(getRequestById(subjects.student, requestId)).resolves.toEqual({ id: requestId });
  });

  it("blocks another requester (IDOR protection)", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(getRequestById(subjects.otherStudent, requestId)).rejects.toMatchObject({ statusCode: 403 });
    expect(requestRepository.findDetailById).not.toHaveBeenCalled();
  });

  it("allows an assigned technician but not another technician", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ currentAssigneeId: "technician-1" }) as never,
    );
    await expect(getRequestById(subjects.technician, requestId)).resolves.toBeTruthy();

    await expect(getRequestById(subjects.otherTechnician, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it.each(["coordinator", "supervisor", "systemAdmin"] as const)(
    "allows %s oversight/admin read access",
    async (key) => {
      vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
      await expect(getRequestById(subjects[key], requestId)).resolves.toBeTruthy();
    },
  );

  it("denies management request-level access", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(getRequestById(subjects.management, requestId)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("returns 404 for a missing request", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(null);
    await expect(getRequestById(subjects.student, requestId)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("updateRequest", () => {
  it("lets the owner edit details before assignment", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    vi.mocked(requestRepository.countActiveAssignments).mockResolvedValue(0);
    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);

    await updateRequest(subjects.student, requestId, { title: "Updated title" }, meta);

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ title: "Updated title", lastActivityAt: expect.any(Date) }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_REVIEWED" }),
    );
  });

  it("blocks owner edits once the request is assigned", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "ASSIGNED" }) as never,
    );
    await expect(
      updateRequest(subjects.student, requestId, { title: "Updated title" }, meta),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("blocks owner edits when an active assignment exists in a race", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    vi.mocked(requestRepository.countActiveAssignments).mockResolvedValue(1);

    await expect(
      updateRequest(subjects.student, requestId, { title: "Updated title" }, meta),
    ).rejects.toMatchObject({ code: "REQUEST_LOCKED" });
  });

  it("lets a coordinator change priority with a reason", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);

    await updateRequest(
      subjects.coordinator,
      requestId,
      { priority: "HIGH", reason: "Safety risk reported" },
      meta,
    );

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ priority: "HIGH" }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_PRIORITY_CHANGED" }),
    );
  });

  it("requires a reason for coordinator priority changes", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(
      updateRequest(subjects.coordinator, requestId, { priority: "HIGH" }, meta),
    ).rejects.toMatchObject({ code: "REASON_REQUIRED" });
  });

  it("blocks technicians and system administrators from metadata changes", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ currentAssigneeId: "technician-1" }) as never,
    );
    await expect(
      updateRequest(subjects.technician, requestId, { title: "Updated title" }, meta),
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      updateRequest(subjects.systemAdmin, requestId, { priority: "HIGH" }, meta),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("handles a review status transition with history and first response", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);

    await updateRequest(subjects.coordinator, requestId, { status: "UNDER_REVIEW" }, meta);

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "UNDER_REVIEW", firstResponseAt: expect.any(Date) }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ fromStatus: "SUBMITTED", toStatus: "UNDER_REVIEW" }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_STATUS_CHANGED" }),
    );
  });

  it("refuses assignment transitions in the request module", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "UNDER_REVIEW" }) as never,
    );
    await expect(
      updateRequest(subjects.coordinator, requestId, { status: "ASSIGNED" }, meta),
    ).rejects.toMatchObject({ code: "WORKFLOW_STEP_UNAVAILABLE", statusCode: 409 });
  });

  it("rejects invalid lifecycle transitions", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(
      updateRequest(subjects.coordinator, requestId, { status: "CLOSED" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION", statusCode: 400 });
  });

  it("requires a clarification message when awaiting information", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "UNDER_REVIEW" }) as never,
    );
    await expect(
      updateRequest(subjects.coordinator, requestId, { status: "AWAITING_INFORMATION" }, meta),
    ).rejects.toMatchObject({ code: "CLARIFICATION_MESSAGE_REQUIRED" });

    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);
    await updateRequest(
      subjects.coordinator,
      requestId,
      { status: "AWAITING_INFORMATION", note: "Which room is affected?" },
      meta,
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({
        status: "AWAITING_INFORMATION",
        clarificationMessage: "Which room is affected?",
      }),
    );
  });

  it("requires a reason when rejecting", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "UNDER_REVIEW" }) as never,
    );
    await expect(
      updateRequest(subjects.coordinator, requestId, { status: "REJECTED" }, meta),
    ).rejects.toMatchObject({ code: "REASON_REQUIRED" });
  });

  it("keeps REJECTED distinct from CANCELLED when a coordinator rejects", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "UNDER_REVIEW" }) as never,
    );
    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);

    await updateRequest(
      subjects.coordinator,
      requestId,
      { status: "REJECTED", reason: "Outside supported service scope" },
      meta,
    );

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({
        status: "REJECTED",
        rejectionReason: "Outside supported service scope",
      }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ toStatus: "REJECTED" }),
    );
  });

  it("reports when nothing actually changes", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(
      updateRequest(subjects.student, requestId, { priority: "MEDIUM" }, meta),
    ).rejects.toMatchObject({ code: "NOTHING_TO_UPDATE" });
  });
});

describe("cancelRequest", () => {
  it("lets the owner cancel an unassigned request and records history and audit", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);

    await cancelRequest(subjects.student, requestId, { reason: "Reported by mistake" }, meta);

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "CANCELLED" }),
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.not.objectContaining({ rejectionReason: expect.anything() }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        fromStatus: "SUBMITTED",
        toStatus: "CANCELLED",
        reason: "Cancelled: Reported by mistake",
      }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_CANCELLED" }),
    );
    // The requester is the actor, so no self-notification is created.
    expect(createNotification).not.toHaveBeenCalled();
  });

  it("lets a coordinator cancel a request under review", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "UNDER_REVIEW" }) as never,
    );
    vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);

    await expect(
      cancelRequest(subjects.coordinator, requestId, { reason: "Duplicate report" }, meta),
    ).resolves.toBeTruthy();
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it("refuses cancellation after assignment", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ status: "ASSIGNED" }) as never,
    );
    await expect(
      cancelRequest(subjects.student, requestId, { reason: "No longer needed" }, meta),
    ).rejects.toMatchObject({ code: "REQUEST_NOT_CANCELLABLE", statusCode: 409 });
  });

  it("blocks other requesters, technicians and system administrators", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);

    for (const key of ["otherStudent", "technician", "systemAdmin"] as const) {
      await expect(
        cancelRequest(subjects[key], requestId, { reason: "No longer needed" }, meta),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
  });

  it("returns 404 for a missing request", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(null);
    await expect(
      cancelRequest(subjects.student, requestId, { reason: "No longer needed" }, meta),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("getRequestHistory", () => {
  const statusEntry = {
    id: "s1",
    fromStatus: null,
    toStatus: "SUBMITTED",
    reason: "Request submitted",
    notes: null,
    changedAt: new Date("2026-01-01T10:00:00Z"),
    changedByUser: { id: "student-1", fullName: "Student One" },
  };
  const assignmentEntry = {
    id: "a1",
    status: "ACTIVE",
    assignedAt: new Date("2026-01-01T11:00:00Z"),
    acceptedAt: null,
    completedAt: null,
    unassignedAt: null,
    reason: null,
    assignedToUser: { id: "technician-1", fullName: "Tech One" },
    serviceTeam: { id: "team-1", name: "Water Services" },
    assignedByUser: { id: "coordinator-1", fullName: "Coordinator One" },
  };
  const publicWork = {
    id: "w1",
    note: "Inspected the pipe.",
    progressStatus: "IN_PROGRESS",
    isInternal: false,
    supportRequested: false,
    escalationRequested: false,
    createdAt: new Date("2026-01-01T12:00:00Z"),
    author: { id: "technician-1", fullName: "Tech One" },
  };
  const internalWork = {
    ...publicWork,
    id: "w2",
    note: "Internal note: bring a spare valve.",
    isInternal: true,
    createdAt: new Date("2026-01-01T13:00:00Z"),
  };

  beforeEach(() => {
    vi.mocked(requestRepository.listStatusHistoryForTimeline).mockResolvedValue([statusEntry] as never);
    vi.mocked(requestRepository.listAssignmentsForTimeline).mockResolvedValue([assignmentEntry] as never);
    vi.mocked(requestRepository.listWorkUpdatesForTimeline).mockResolvedValue([publicWork, internalWork] as never);
  });

  it("returns a chronological timeline for the owner without internal notes", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);

    const timeline = await getRequestHistory(subjects.student, requestId);

    expect(timeline.map((entry) => entry.type)).toEqual(["STATUS_CHANGED", "ASSIGNMENT", "WORK_UPDATE"]);
    expect(timeline).toHaveLength(3);
    expect(timeline.some((entry) => entry.type === "WORK_UPDATE" && entry.internal)).toBe(false);
  });

  it("includes internal work updates for an assigned technician", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(
      accessContext({ currentAssigneeId: "technician-1" }) as never,
    );

    const timeline = await getRequestHistory(subjects.technician, requestId);
    expect(timeline.filter((entry) => entry.type === "WORK_UPDATE")).toHaveLength(2);
  });

  it("blocks unauthorized users and reports missing requests", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(accessContext() as never);
    await expect(getRequestHistory(subjects.otherStudent, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });

    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(null);
    await expect(getRequestHistory(subjects.student, requestId)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
