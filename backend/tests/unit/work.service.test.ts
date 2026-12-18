import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/repositories/work.repository", () => ({
  workRepository: {
    runInTransaction: vi.fn(),
    findRequestForWork: vi.fn(),
    createWorkUpdate: vi.fn(),
    listWorkUpdates: vi.fn(),
    countWorkUpdates: vi.fn(),
    createClarification: vi.fn(),
    findOpenClarification: vi.fn(),
    findClarificationForAccess: vi.fn(),
    respondToClarification: vi.fn(),
    listClarifications: vi.fn(),
    createResolution: vi.fn(),
    findResolutionForAccess: vi.fn(),
    findSubmittedResolution: vi.fn(),
    reviewResolution: vi.fn(),
    countApprovedResolutions: vi.fn(),
    listResolutions: vi.fn(),
    completeActiveAssignment: vi.fn(),
    releaseActiveAssignment: vi.fn(),
  },
}));

vi.mock("../../src/repositories/request.repository", () => ({
  requestRepository: {
    lockById: vi.fn(),
    update: vi.fn(),
    createStatusHistory: vi.fn(),
    findAccessContextById: vi.fn(),
    listStatusHistoryForTimeline: vi.fn(),
    listAssignmentsForTimeline: vi.fn(),
  },
}));

vi.mock("../../src/services/audit.service", () => ({ recordAudit: vi.fn() }));

vi.mock("../../src/services/notification.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/notification.service")>();
  return {
    ...actual,
    createNotification: vi.fn(),
    notifyRoleHolders: vi.fn(),
    notifyUsers: vi.fn(),
  };
});

import { workRepository } from "../../src/repositories/work.repository";
import { requestRepository } from "../../src/repositories/request.repository";
import { recordAudit } from "../../src/services/audit.service";
import { createNotification, notifyRoleHolders, notifyUsers } from "../../src/services/notification.service";
import {
  approveResolution,
  closeRequest,
  createWorkUpdate,
  getWorkHistory,
  listClarifications,
  listResolutions,
  listWorkUpdates,
  rejectResolution,
  reopenRequest,
  requestClarification,
  respondToClarification,
  submitResolution,
  type WorkSubject,
} from "../../src/services/work.service";

const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const assignmentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const clarificationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const resolutionId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const technicianId = "22222222-2222-4222-8222-222222222222";
const coordinatorId = "44444444-4444-4444-8444-444444444444";
const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

const subjects: Record<string, WorkSubject> = {
  student: { userId: "student-1", roles: ["STUDENT"] },
  otherStudent: { userId: "student-2", roles: ["STUDENT"] },
  coordinator: { userId: coordinatorId, roles: ["COORDINATOR"] },
  technician: { userId: technicianId, roles: ["TECHNICIAN"] },
  otherTechnician: { userId: "33333333-3333-4333-8333-333333333333", roles: ["TECHNICIAN"] },
  supervisor: { userId: "supervisor-1", roles: ["SUPERVISOR"] },
  management: { userId: "management-1", roles: ["MANAGEMENT"] },
  systemAdmin: { userId: "system-admin-1", roles: ["SYSTEM_ADMIN"] },
};

const acceptedAssignment = {
  id: assignmentId,
  assignedToUserId: technicianId,
  acceptedAt: new Date(),
  status: "ACTIVE",
};

function requestForWork(overrides: Record<string, unknown> = {}) {
  return {
    id: requestId,
    referenceNumber: "INU-2026-000001",
    title: "Leak",
    status: "IN_PROGRESS",
    requesterId: "student-1",
    currentAssigneeId: technicianId,
    currentTeamId: "11111111-1111-4111-8111-111111111111",
    clarificationMessage: null,
    resolvedAt: null,
    closedAt: null,
    assignments: [acceptedAssignment],
    ...overrides,
  };
}

const clarificationAccess = {
  id: clarificationId,
  requestId,
  assignmentId,
  requestedById: technicianId,
  status: "OPEN",
  request: {
    id: requestId,
    referenceNumber: "INU-2026-000001",
    requesterId: "student-1",
    status: "AWAITING_INFORMATION",
    currentAssigneeId: technicianId,
    assignments: [acceptedAssignment],
  },
};

const resolutionAccess = {
  id: resolutionId,
  requestId,
  assignmentId,
  submittedById: technicianId,
  status: "SUBMITTED",
  request: {
    id: requestId,
    referenceNumber: "INU-2026-000001",
    requesterId: "student-1",
    status: "RESOLVED",
    assignments: [acceptedAssignment],
  },
};

const workUpdateRecord = {
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  requestId,
  assignmentId,
  note: "Replaced valve",
  progressStatus: "IN_PROGRESS",
  isInternal: false,
  supportRequested: false,
  escalationRequested: false,
  timeSpentMinutes: 30,
  createdAt: new Date("2026-02-01T10:00:00Z"),
  author: { id: technicianId, fullName: "Tech One", department: null },
  assignment: { id: assignmentId, serviceTeam: { id: "team-1", name: "Water" } },
};

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(workRepository.runInTransaction).mockImplementation(
    ((work: (tx: unknown) => Promise<unknown>) => work({})) as never,
  );
  vi.mocked(requestRepository.lockById).mockResolvedValue(undefined as never);
  vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);
  vi.mocked(requestRepository.createStatusHistory).mockResolvedValue({} as never);
  vi.mocked(requestRepository.listStatusHistoryForTimeline).mockResolvedValue([] as never);
  vi.mocked(requestRepository.listAssignmentsForTimeline).mockResolvedValue([] as never);
  vi.mocked(workRepository.findRequestForWork).mockResolvedValue(requestForWork() as never);
  vi.mocked(workRepository.createWorkUpdate).mockResolvedValue(workUpdateRecord as never);
  vi.mocked(workRepository.findOpenClarification).mockResolvedValue(null);
  vi.mocked(workRepository.findClarificationForAccess).mockResolvedValue(clarificationAccess as never);
  vi.mocked(workRepository.respondToClarification).mockResolvedValue({ count: 1 } as never);
  vi.mocked(workRepository.findSubmittedResolution).mockResolvedValue(null);
  vi.mocked(workRepository.createResolution).mockResolvedValue({ id: resolutionId } as never);
  vi.mocked(workRepository.findResolutionForAccess).mockResolvedValue(resolutionAccess as never);
  vi.mocked(workRepository.reviewResolution).mockResolvedValue({ count: 1 } as never);
  vi.mocked(workRepository.countApprovedResolutions).mockResolvedValue(1);
  vi.mocked(workRepository.completeActiveAssignment).mockResolvedValue({ count: 1 } as never);
  vi.mocked(workRepository.releaseActiveAssignment).mockResolvedValue({ count: 1 } as never);
  vi.mocked(workRepository.listWorkUpdates).mockResolvedValue([] as never);
  vi.mocked(workRepository.countWorkUpdates).mockResolvedValue(0);
  vi.mocked(workRepository.listClarifications).mockResolvedValue([] as never);
  vi.mocked(workRepository.listResolutions).mockResolvedValue([] as never);
});

describe("work updates", () => {
  it("lets the accepted assigned technician record work", async () => {
    const result = await createWorkUpdate(
      subjects.technician,
      requestId,
      { note: "Replaced valve", progressStatus: "IN_PROGRESS", timeSpentMinutes: 30 },
      meta,
    );

    expect(result).toBe(workUpdateRecord);
    expect(requestRepository.lockById).toHaveBeenCalledWith({}, requestId);
    expect(workRepository.createWorkUpdate).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        requestId,
        assignmentId,
        authorId: technicianId,
        isInternal: false,
      }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ entityType: "ServiceRequest", entityId: requestId }),
    );
  });

  it("rejects a technician without an accepted assignment", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ assignments: [{ ...acceptedAssignment, acceptedAt: null }] }) as never,
    );
    await expect(
      createWorkUpdate(subjects.technician, requestId, { note: "Some work" }, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_ACCEPTED", statusCode: 403 });
  });

  it("rejects a request that is not in a working status", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "AWAITING_INFORMATION" }) as never,
    );
    await expect(
      createWorkUpdate(subjects.technician, requestId, { note: "Some work" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_WORKFLOW_STATE" });
  });

  it("rejects a coordinator and a missing request", async () => {
    await expect(
      createWorkUpdate(subjects.coordinator, requestId, { note: "Some work" }, meta),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(null);
    await expect(
      createWorkUpdate(subjects.technician, requestId, { note: "Some work" }, meta),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("hides internal notes from the owning requester in the list", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: technicianId,
      assignments: [{ assignedToUserId: technicianId }],
    } as never);
    vi.mocked(workRepository.listWorkUpdates).mockImplementation(
      ((_requestId: string, _skip: number, _take: number, scope?: { isInternal?: boolean }) =>
        Promise.resolve(
          [
            { ...workUpdateRecord, id: "public", isInternal: false },
            { ...workUpdateRecord, id: "internal", isInternal: true },
          ].filter((entry) => scope?.isInternal === undefined || entry.isInternal === scope.isInternal),
        )) as never,
    );
    vi.mocked(workRepository.countWorkUpdates).mockImplementation(
      ((_requestId: string, scope?: { isInternal?: boolean }) =>
        Promise.resolve(scope?.isInternal === false ? 1 : 2)) as never,
    );

    const result = await listWorkUpdates(subjects.student, requestId, 1, 20);
    expect(result.items.map((item) => item.id)).toEqual(["public"]);
    expect(result.pagination.total).toBe(1);
  });

  it("shows internal notes to oversight roles", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: technicianId,
      assignments: [{ assignedToUserId: technicianId }],
    } as never);
    vi.mocked(workRepository.listWorkUpdates).mockResolvedValue([
      { ...workUpdateRecord, id: "internal", isInternal: true },
    ] as never);
    vi.mocked(workRepository.countWorkUpdates).mockResolvedValue(1);

    const result = await listWorkUpdates(subjects.coordinator, requestId, 1, 20);
    expect(result.items).toHaveLength(1);
  });

  it("blocks another requester from reading work updates", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: null,
      assignments: [],
    } as never);

    await expect(listWorkUpdates(subjects.otherStudent, requestId, 1, 20)).rejects.toMatchObject({
      statusCode: 403,
    });
  });
});

describe("clarification workflow", () => {
  it("lets the assigned technician request clarification", async () => {
    vi.mocked(workRepository.createClarification).mockResolvedValue({ id: clarificationId } as never);

    const result = await requestClarification(
      subjects.technician,
      requestId,
      { question: "Which room is affected?" },
      meta,
    );

    expect(result).toEqual({ id: clarificationId });
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({
        status: "AWAITING_INFORMATION",
        clarificationMessage: "Which room is affected?",
      }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ fromStatus: "IN_PROGRESS", toStatus: "AWAITING_INFORMATION" }),
    );
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it("rejects an open duplicate, a non-working status and an unassigned technician", async () => {
    vi.mocked(workRepository.findOpenClarification).mockResolvedValue({ id: "open" } as never);
    await expect(
      requestClarification(subjects.technician, requestId, { question: "Which room?" }, meta),
    ).rejects.toMatchObject({ code: "CLARIFICATION_ALREADY_OPEN" });

    vi.mocked(workRepository.findOpenClarification).mockResolvedValue(null);
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "ASSIGNED" }) as never,
    );
    await expect(
      requestClarification(subjects.technician, requestId, { question: "Which room?" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_WORKFLOW_STATE" });

    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ assignments: [] }) as never,
    );
    await expect(
      requestClarification(subjects.technician, requestId, { question: "Which room?" }, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_ACCEPTED" });
  });

  it("lets the owning requester answer and resumes work", async () => {
    const result = await respondToClarification(
      subjects.student,
      clarificationId,
      { response: "Science Block A, Room 204" },
      meta,
    );

    expect(workRepository.respondToClarification).toHaveBeenCalledWith(
      {},
      clarificationId,
      "student-1",
      "Science Block A, Room 204",
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "IN_PROGRESS", clarificationMessage: null }),
    );
    expect(result).toMatchObject({ status: "ANSWERED", requestStatus: "IN_PROGRESS" });
  });

  it("returns to review when there is no accepted technician", async () => {
    vi.mocked(workRepository.findClarificationForAccess).mockResolvedValue({
      ...clarificationAccess,
      request: {
        ...clarificationAccess.request,
        assignments: [{ ...acceptedAssignment, acceptedAt: null }],
      },
    } as never);

    const result = await respondToClarification(
      subjects.student,
      clarificationId,
      { response: "More detail" },
      meta,
    );
    expect(result.requestStatus).toBe("UNDER_REVIEW");
  });

  it("blocks unrelated users and already answered clarifications", async () => {
    await expect(
      respondToClarification(subjects.otherStudent, clarificationId, { response: "x" }, meta),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(workRepository.findClarificationForAccess).mockResolvedValue({
      ...clarificationAccess,
      status: "ANSWERED",
    } as never);
    await expect(
      respondToClarification(subjects.student, clarificationId, { response: "x" }, meta),
    ).rejects.toMatchObject({ code: "CLARIFICATION_NOT_OPEN" });
  });

  it("detects a concurrent response", async () => {
    vi.mocked(workRepository.respondToClarification).mockResolvedValue({ count: 0 } as never);
    await expect(
      respondToClarification(subjects.student, clarificationId, { response: "x" }, meta),
    ).rejects.toMatchObject({ code: "CLARIFICATION_CONFLICT" });
  });

  it("lists clarifications for the owner and blocks outsiders", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: null,
      assignments: [],
    } as never);
    vi.mocked(workRepository.listClarifications).mockResolvedValue([{ id: clarificationId }] as never);

    await expect(listClarifications(subjects.student, requestId)).resolves.toHaveLength(1);
    await expect(listClarifications(subjects.otherStudent, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });
  });
});

describe("resolution workflow", () => {
  it("lets the accepted technician submit a resolution without closing the request", async () => {
    const result = await submitResolution(
      subjects.technician,
      requestId,
      {
        problemIdentified: "Broken pipe",
        workCompleted: "Replaced pipe",
        outcome: "Leak stopped",
      },
      meta,
    );

    expect(result).toEqual({ id: resolutionId });
    expect(workRepository.createResolution).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ requestId, assignmentId, submittedById: technicianId }),
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "RESOLVED", resolvedAt: expect.any(Date) }),
    );
    expect(requestRepository.update).not.toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "CLOSED" }),
    );
    expect(notifyRoleHolders).toHaveBeenCalled();
  });

  it("rejects non-working requests, duplicates and unassigned technicians", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "ASSIGNED" }) as never,
    );
    await expect(
      submitResolution(subjects.technician, requestId, { problemIdentified: "a", workCompleted: "b", outcome: "c" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_WORKFLOW_STATE" });

    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(requestForWork() as never);
    vi.mocked(workRepository.findSubmittedResolution).mockResolvedValue({ id: "existing" } as never);
    await expect(
      submitResolution(subjects.technician, requestId, { problemIdentified: "a", workCompleted: "b", outcome: "c" }, meta),
    ).rejects.toMatchObject({ code: "RESOLUTION_ALREADY_SUBMITTED" });

    vi.mocked(workRepository.findSubmittedResolution).mockResolvedValue(null);
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ assignments: [] }) as never,
    );
    await expect(
      submitResolution(subjects.technician, requestId, { problemIdentified: "a", workCompleted: "b", outcome: "c" }, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_ACCEPTED" });
  });

  it("lets a coordinator approve a resolution", async () => {
    const result = await approveResolution(subjects.coordinator, resolutionId, meta);
    expect(workRepository.reviewResolution).toHaveBeenCalledWith({}, resolutionId, coordinatorId, "APPROVED");
    expect(result).toEqual({ id: resolutionId, status: "APPROVED" });
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ description: "Resolution approved" }));
  });

  it("prevents double approval and blocks non-reviewers", async () => {
    vi.mocked(workRepository.findResolutionForAccess).mockResolvedValue({
      ...resolutionAccess,
      status: "APPROVED",
    } as never);
    await expect(approveResolution(subjects.coordinator, resolutionId, meta)).rejects.toMatchObject({
      code: "RESOLUTION_ALREADY_REVIEWED",
    });

    vi.mocked(workRepository.findResolutionForAccess).mockResolvedValue(resolutionAccess as never);
    for (const key of ["technician", "student", "systemAdmin", "management"] as const) {
      await expect(approveResolution(subjects[key], resolutionId, meta)).rejects.toMatchObject({
        statusCode: 403,
      });
    }
  });

  it("rejects a resolution with a reason and returns the request to work", async () => {
    await rejectResolution(subjects.coordinator, resolutionId, "Insufficient evidence", meta);

    expect(workRepository.reviewResolution).toHaveBeenCalledWith(
      {},
      resolutionId,
      coordinatorId,
      "REJECTED",
      "Insufficient evidence",
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "IN_PROGRESS" }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ fromStatus: "RESOLVED", toStatus: "IN_PROGRESS" }),
    );
    expect(notifyUsers).toHaveBeenCalled();
  });

  it("lists resolutions for the owner and blocks outsiders", async () => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: null,
      assignments: [],
    } as never);
    vi.mocked(workRepository.listResolutions).mockResolvedValue([{ id: resolutionId }] as never);

    await expect(listResolutions(subjects.student, requestId)).resolves.toHaveLength(1);
    await expect(listResolutions(subjects.otherStudent, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });
  });
});

describe("closure and reopening", () => {
  it("closes a resolved request with an approved resolution", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "RESOLVED" }) as never,
    );

    await closeRequest(subjects.coordinator, requestId, { closureNote: "Verified" }, meta);

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "CLOSED", closedAt: expect.any(Date) }),
    );
    expect(workRepository.completeActiveAssignment).toHaveBeenCalled();
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "REQUEST_CLOSED" }));
  });

  it("refuses closure without a resolved state or approved resolution", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "IN_PROGRESS" }) as never,
    );
    await expect(closeRequest(subjects.coordinator, requestId, {}, meta)).rejects.toMatchObject({
      code: "INVALID_WORKFLOW_STATE",
    });

    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "RESOLVED" }) as never,
    );
    vi.mocked(workRepository.countApprovedResolutions).mockResolvedValue(0);
    await expect(closeRequest(subjects.coordinator, requestId, {}, meta)).rejects.toMatchObject({
      code: "RESOLUTION_NOT_APPROVED",
    });
  });

  it("blocks students and technicians from closing", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "RESOLVED" }) as never,
    );
    for (const key of ["student", "technician"] as const) {
      await expect(closeRequest(subjects[key], requestId, {}, meta)).rejects.toMatchObject({
        statusCode: 403,
      });
    }
  });

  it("reopens a closed request, clears current assignment and preserves history", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "CLOSED" }) as never,
    );

    await reopenRequest(subjects.coordinator, requestId, { reason: "Leak returned" }, meta);

    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({
        status: "REOPENED",
        currentAssigneeId: null,
        currentTeam: { disconnect: true },
        closedAt: null,
      }),
    );
    expect(workRepository.releaseActiveAssignment).toHaveBeenCalled();
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "REQUEST_REOPENED" }));
  });

  it("refuses reopening an ineligible request and unauthorized roles", async () => {
    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "IN_PROGRESS" }) as never,
    );
    await expect(
      reopenRequest(subjects.coordinator, requestId, { reason: "Still broken" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION" });

    vi.mocked(workRepository.findRequestForWork).mockResolvedValue(
      requestForWork({ status: "CLOSED" }) as never,
    );
    for (const key of ["student", "technician"] as const) {
      await expect(
        reopenRequest(subjects[key], requestId, { reason: "Still broken" }, meta),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
  });
});

describe("work history", () => {
  beforeEach(() => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: technicianId,
      assignments: [{ assignedToUserId: technicianId }],
    } as never);
    vi.mocked(workRepository.listWorkUpdates).mockResolvedValue([
      { ...workUpdateRecord, id: "public", createdAt: new Date("2026-02-01T10:00:00Z"), isInternal: false },
      { ...workUpdateRecord, id: "internal", createdAt: new Date("2026-02-01T11:00:00Z"), isInternal: true },
    ] as never);
    vi.mocked(workRepository.listClarifications).mockResolvedValue([
      { id: clarificationId, createdAt: new Date("2026-02-01T09:00:00Z"), question: "Which room?", requestedBy: { id: technicianId }, status: "ANSWERED" },
    ] as never);
    vi.mocked(workRepository.listResolutions).mockResolvedValue([
      { id: resolutionId, submittedAt: new Date("2026-02-01T12:00:00Z"), status: "SUBMITTED", submittedBy: { id: technicianId } },
    ] as never);
    vi.mocked(requestRepository.listStatusHistoryForTimeline).mockResolvedValue([
      { id: "s1", changedAt: new Date("2026-02-01T08:00:00Z"), toStatus: "IN_PROGRESS", fromStatus: "ASSIGNED", changedByUser: { id: coordinatorId } },
    ] as never);
    vi.mocked(requestRepository.listAssignmentsForTimeline).mockResolvedValue([
      {
        id: "a1",
        assignedAt: new Date("2026-02-01T07:30:00Z"),
        status: "ACTIVE",
        assignedByUser: { id: coordinatorId },
        serviceTeam: { id: "team-1", name: "Electrical" },
        assignedToUser: { id: technicianId, fullName: "Technician" },
      },
    ] as never);
  });

  it("returns a chronological timeline and hides internal notes from the owner", async () => {
    const { timeline } = await getWorkHistory(subjects.student, requestId);

    expect(timeline.map((entry) => entry.type)).toEqual([
      "ASSIGNMENT",
      "STATUS_CHANGED",
      "CLARIFICATION",
      "WORK_UPDATE",
      "RESOLUTION",
    ]);
    expect(timeline.filter((entry) => entry.type === "WORK_UPDATE")).toHaveLength(1);
  });

  it("shows internal notes to oversight users", async () => {
    const { timeline } = await getWorkHistory(subjects.coordinator, requestId);
    expect(timeline.filter((entry) => entry.type === "WORK_UPDATE")).toHaveLength(2);
  });

  it("blocks outsiders and reports missing requests", async () => {
    await expect(getWorkHistory(subjects.otherStudent, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });

    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(null);
    await expect(getWorkHistory(subjects.student, requestId)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
