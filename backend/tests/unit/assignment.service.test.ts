import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/repositories/assignment.repository", () => ({
  assignmentRepository: {
    runInTransaction: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
    findForAccess: vi.fn(),
    findForMutation: vi.fn(),
    findRequestForAssignment: vi.fn(),
    findActiveByRequest: vi.fn(),
    updateMany: vi.fn(),
    findTechnicianEligibility: vi.fn(),
    list: vi.fn(),
    count: vi.fn(),
    listHistoryByRequest: vi.fn(),
  },
}));

vi.mock("../../src/repositories/catalog.repository", () => ({
  catalogRepository: { findActiveTeamById: vi.fn() },
}));

vi.mock("../../src/repositories/request.repository", () => ({
  requestRepository: {
    lockById: vi.fn(),
    update: vi.fn(),
    createStatusHistory: vi.fn(),
    findAccessContextById: vi.fn(),
  },
}));

vi.mock("../../src/services/audit.service", () => ({ recordAudit: vi.fn() }));

vi.mock("../../src/services/notification.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/notification.service")>();
  return { ...actual, createNotification: vi.fn() };
});

import { assignmentRepository } from "../../src/repositories/assignment.repository";
import { catalogRepository } from "../../src/repositories/catalog.repository";
import { requestRepository } from "../../src/repositories/request.repository";
import { recordAudit } from "../../src/services/audit.service";
import { createNotification } from "../../src/services/notification.service";
import {
  acceptAssignment,
  assignRequest,
  declineAssignment,
  reassignRequest,
  type AssignmentSubject,
} from "../../src/services/assignment.service";

const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const assignmentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const teamId = "11111111-1111-4111-8111-111111111111";
const technicianId = "22222222-2222-4222-8222-222222222222";
const otherTechnicianId = "33333333-3333-4333-8333-333333333333";
const coordinatorId = "44444444-4444-4444-8444-444444444444";
const categoryId = "55555555-5555-4555-8555-555555555555";
const otherCategoryId = "66666666-6666-4666-8666-666666666666";
const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

const subjects: Record<string, AssignmentSubject> = {
  student: { userId: "student-1", roles: ["STUDENT"] },
  coordinator: { userId: coordinatorId, roles: ["COORDINATOR"] },
  technician: { userId: technicianId, roles: ["TECHNICIAN"] },
  otherTechnician: { userId: otherTechnicianId, roles: ["TECHNICIAN"] },
  supervisor: { userId: "supervisor-1", roles: ["SUPERVISOR"] },
  management: { userId: "management-1", roles: ["MANAGEMENT"] },
  systemAdmin: { userId: "system-admin-1", roles: ["SYSTEM_ADMIN"] },
};

const assignmentSummary = {
  id: assignmentId,
  requestId,
  status: "ACTIVE",
  assignmentNote: null,
  reason: null,
  assignedAt: new Date(),
  acceptedAt: null,
  completedAt: null,
  unassignedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  assignedToUser: { id: technicianId, fullName: "Tech One", department: null },
  serviceTeam: { id: teamId, name: "Water Services" },
  assignedByUser: { id: coordinatorId, fullName: "Coordinator One" },
  request: {
    id: requestId,
    referenceNumber: "INU-2026-000001",
    title: "Leak",
    status: "ASSIGNED",
    priority: "MEDIUM",
    requester: { id: "student-1", fullName: "Student One" },
    category: { id: categoryId, code: "WATER", name: "Water Supply" },
  },
};

const assignmentAccess = {
  id: assignmentId,
  requestId,
  assignedToUserId: technicianId,
  serviceTeamId: teamId,
  assignedByUserId: coordinatorId,
  status: "ACTIVE",
  acceptedAt: null,
  completedAt: null,
  unassignedAt: null,
  request: {
    id: requestId,
    referenceNumber: "INU-2026-000001",
    status: "ASSIGNED",
    requesterId: "student-1",
    categoryId,
    currentAssigneeId: technicianId,
    currentTeamId: teamId,
  },
};

const requestRecord = {
  id: requestId,
  referenceNumber: "INU-2026-000001",
  title: "Leak",
  status: "UNDER_REVIEW",
  categoryId,
  requesterId: "student-1",
  currentAssigneeId: null,
  currentTeamId: null,
};

const eligibility = {
  id: technicianId,
  fullName: "Tech One",
  status: "ACTIVE",
  roles: [{ role: { code: "TECHNICIAN" } }],
  teamMemberships: [{ serviceTeamId: teamId, isActive: true }],
};

const assignInput = { serviceTeamId: teamId, assignedToUserId: technicianId, assignmentNote: "Please inspect" };

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(assignmentRepository.runInTransaction).mockImplementation(
    ((work: (tx: unknown) => Promise<unknown>) => work({})) as never,
  );

  vi.mocked(catalogRepository.findActiveTeamById).mockResolvedValue({
    id: teamId,
    name: "Water Services",
    categoryId: null,
  } as never);
  vi.mocked(assignmentRepository.findTechnicianEligibility).mockResolvedValue(eligibility as never);
  vi.mocked(requestRepository.lockById).mockResolvedValue(undefined as never);
  vi.mocked(assignmentRepository.findRequestForAssignment).mockResolvedValue(requestRecord as never);
  vi.mocked(assignmentRepository.findActiveByRequest).mockResolvedValue(null);
  vi.mocked(assignmentRepository.create).mockResolvedValue(assignmentSummary as never);
  vi.mocked(assignmentRepository.findById).mockResolvedValue(assignmentSummary as never);
  vi.mocked(assignmentRepository.updateMany).mockResolvedValue({ count: 1 } as never);
  vi.mocked(requestRepository.update).mockResolvedValue({ id: requestId } as never);
});

describe("assignRequest", () => {
  it("assigns a request, updates it, records history, audit and notification", async () => {
    const result = await assignRequest(subjects.coordinator, requestId, assignInput, meta);

    expect(result).toBe(assignmentSummary);
    expect(requestRepository.lockById).toHaveBeenCalledWith({}, requestId);
    expect(assignmentRepository.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        requestId,
        assignedToUserId: technicianId,
        serviceTeamId: teamId,
        assignedByUserId: coordinatorId,
        status: "ACTIVE",
      }),
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({
        status: "ASSIGNED",
        currentAssigneeId: technicianId,
        currentTeam: { connect: { id: teamId } },
      }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ fromStatus: "UNDER_REVIEW", toStatus: "ASSIGNED" }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_ASSIGNED" }),
    );
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it("returns 404 when the request does not exist", async () => {
    vi.mocked(assignmentRepository.findRequestForAssignment).mockResolvedValue(null);
    await expect(
      assignRequest(subjects.coordinator, requestId, assignInput, meta),
    ).rejects.toMatchObject({ statusCode: 404, code: "REQUEST_NOT_FOUND" });
  });

  it("rejects a request that is not assignable", async () => {
    vi.mocked(assignmentRepository.findRequestForAssignment).mockResolvedValue({
      ...requestRecord,
      status: "IN_PROGRESS",
    } as never);
    await expect(
      assignRequest(subjects.coordinator, requestId, assignInput, meta),
    ).rejects.toMatchObject({ code: "REQUEST_NOT_ASSIGNABLE", statusCode: 409 });
  });

  it("rejects a concurrent or duplicate active assignment after locking", async () => {
    vi.mocked(assignmentRepository.findActiveByRequest).mockResolvedValue({
      id: "existing",
    } as never);
    await expect(
      assignRequest(subjects.coordinator, requestId, assignInput, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_EXISTS", statusCode: 409 });
    expect(requestRepository.lockById).toHaveBeenCalled();
    expect(assignmentRepository.create).not.toHaveBeenCalled();
  });

  it("rejects a missing or inactive service team", async () => {
    vi.mocked(catalogRepository.findActiveTeamById).mockResolvedValue(null);
    await expect(
      assignRequest(subjects.coordinator, requestId, assignInput, meta),
    ).rejects.toMatchObject({ code: "SERVICE_TEAM_NOT_FOUND", statusCode: 404 });
  });

  it.each([
    [{ technicianExists: null }, "TECHNICIAN_NOT_FOUND"],
    [{ status: "INACTIVE" }, "TECHNICIAN_INACTIVE"],
    [{ roles: [] }, "MISSING_TECHNICIAN_ROLE"],
    [{ teamMemberships: [] }, "NO_ACTIVE_TEAM_MEMBERSHIP"],
    [{ teamMemberships: [{ serviceTeamId: "other-team", isActive: true }] }, "TEAM_MISMATCH"],
  ])("rejects an ineligible technician %o", async (override, code) => {
    if ("technicianExists" in override) {
      vi.mocked(assignmentRepository.findTechnicianEligibility).mockResolvedValue(null);
    } else {
      vi.mocked(assignmentRepository.findTechnicianEligibility).mockResolvedValue({
        ...eligibility,
        ...override,
      } as never);
    }

    await expect(
      assignRequest(subjects.coordinator, requestId, assignInput, meta),
    ).rejects.toMatchObject({ code });
  });

  it("rejects a team that does not serve the request category", async () => {
    vi.mocked(catalogRepository.findActiveTeamById).mockResolvedValue({
      id: teamId,
      name: "Water Services",
      categoryId: otherCategoryId,
    } as never);

    await expect(
      assignRequest(subjects.coordinator, requestId, assignInput, meta),
    ).rejects.toMatchObject({ code: "TEAM_CATEGORY_MISMATCH" });
  });

  it.each(["student", "technician", "supervisor", "management", "systemAdmin"] as const)(
    "denies assignment to a %s account",
    async (key) => {
      await expect(
        assignRequest(subjects[key], requestId, assignInput, meta),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(assignmentRepository.runInTransaction).not.toHaveBeenCalled();
    },
  );
});

describe("acceptAssignment", () => {
  beforeEach(() => {
    vi.mocked(assignmentRepository.findForAccess).mockResolvedValue(assignmentAccess as never);
    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue(assignmentAccess as never);
  });

  it("lets the assigned technician accept and starts the request", async () => {
    await acceptAssignment(subjects.technician, assignmentId, meta);

    expect(assignmentRepository.updateMany).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ id: assignmentId, assignedToUserId: technicianId, acceptedAt: null }),
      expect.objectContaining({ acceptedAt: expect.any(Date) }),
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "IN_PROGRESS" }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ fromStatus: "ASSIGNED", toStatus: "IN_PROGRESS" }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_STATUS_CHANGED" }),
    );
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it("rejects another technician", async () => {
    await expect(
      acceptAssignment(subjects.otherTechnician, assignmentId, meta),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects an already accepted assignment", async () => {
    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue({
      ...assignmentAccess,
      acceptedAt: new Date(),
    } as never);
    await expect(
      acceptAssignment(subjects.technician, assignmentId, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_ALREADY_ACCEPTED", statusCode: 409 });
  });

  it("rejects an inactive assignment", async () => {
    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue({
      ...assignmentAccess,
      status: "CANCELLED",
    } as never);
    await expect(
      acceptAssignment(subjects.technician, assignmentId, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_ACTIVE" });
  });

  it("rejects a request that is not awaiting a response", async () => {
    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue({
      ...assignmentAccess,
      request: { ...assignmentAccess.request, status: "IN_PROGRESS" },
    } as never);
    await expect(
      acceptAssignment(subjects.technician, assignmentId, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_RESPONSE_NOT_ALLOWED" });
  });

  it("detects a concurrent acceptance", async () => {
    vi.mocked(assignmentRepository.updateMany).mockResolvedValue({ count: 0 } as never);
    await expect(
      acceptAssignment(subjects.technician, assignmentId, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_CONFLICT", statusCode: 409 });
  });

  it("returns 404 for a missing assignment", async () => {
    vi.mocked(assignmentRepository.findForAccess).mockResolvedValue(null);
    await expect(
      acceptAssignment(subjects.technician, assignmentId, meta),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("declineAssignment", () => {
  beforeEach(() => {
    vi.mocked(assignmentRepository.findForAccess).mockResolvedValue(assignmentAccess as never);
    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue(assignmentAccess as never);
  });

  it("declines, returns the request to review, and records history and audit", async () => {
    await declineAssignment(subjects.technician, assignmentId, { reason: "Not my trade" }, meta);

    expect(assignmentRepository.updateMany).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ id: assignmentId, assignedToUserId: technicianId }),
      expect.objectContaining({ status: "CANCELLED", reason: "Not my trade" }),
    );
    expect(requestRepository.update).toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({
        status: "UNDER_REVIEW",
        currentAssigneeId: null,
        currentTeam: { disconnect: true },
      }),
    );
    expect(requestRepository.createStatusHistory).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        fromStatus: "ASSIGNED",
        toStatus: "UNDER_REVIEW",
        reason: "Technician declined assignment: Not my trade",
      }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_STATUS_CHANGED" }),
    );
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it("rejects another technician and an accepted assignment", async () => {
    await expect(
      declineAssignment(subjects.otherTechnician, assignmentId, { reason: "Not my trade" }, meta),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue({
      ...assignmentAccess,
      acceptedAt: new Date(),
    } as never);
    await expect(
      declineAssignment(subjects.technician, assignmentId, { reason: "Not my trade" }, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_ALREADY_ACCEPTED" });
  });

  it("rejects when the request is not in ASSIGNED status", async () => {
    vi.mocked(assignmentRepository.findForMutation).mockResolvedValue({
      ...assignmentAccess,
      request: { ...assignmentAccess.request, status: "ESCALATED" },
    } as never);
    await expect(
      declineAssignment(subjects.technician, assignmentId, { reason: "Not my trade" }, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_RESPONSE_NOT_ALLOWED" });
  });

  it("does not mark the request as completed", async () => {
    await declineAssignment(subjects.technician, assignmentId, { reason: "Not my trade" }, meta);
    expect(requestRepository.update).not.toHaveBeenCalledWith(
      {},
      requestId,
      expect.objectContaining({ status: "RESOLVED" }),
    );
  });
});

describe("reassignRequest", () => {
  beforeEach(() => {
    vi.mocked(assignmentRepository.findRequestForAssignment).mockResolvedValue({
      ...requestRecord,
      status: "ASSIGNED",
      currentAssigneeId: technicianId,
      currentTeamId: teamId,
    } as never);
    vi.mocked(assignmentRepository.findActiveByRequest).mockResolvedValue({
      id: "old-assignment",
      assignedToUserId: technicianId,
      serviceTeamId: teamId,
      status: "ACTIVE",
      assignedAt: new Date(),
    } as never);
    vi.mocked(assignmentRepository.findTechnicianEligibility).mockResolvedValue({
      ...eligibility,
      id: otherTechnicianId,
      fullName: "Tech Two",
    } as never);
  });

  it("preserves the previous assignment and creates a new one", async () => {
    await reassignRequest(
      subjects.coordinator,
      requestId,
      { ...assignInput, assignedToUserId: otherTechnicianId, reason: "Technician unavailable" },
      meta,
    );

    expect(assignmentRepository.updateMany).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ id: "old-assignment", status: "ACTIVE" }),
      expect.objectContaining({ status: "REASSIGNED", reason: "Technician unavailable" }),
    );
    expect(assignmentRepository.create).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        assignedToUserId: otherTechnicianId,
        reason: "Technician unavailable",
        status: "ACTIVE",
      }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "REQUEST_REASSIGNED" }),
    );
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it("rejects a request without an active assignment", async () => {
    vi.mocked(assignmentRepository.findActiveByRequest).mockResolvedValue(null);
    await expect(
      reassignRequest(subjects.coordinator, requestId, { ...assignInput, reason: "Reason text" }, meta),
    ).rejects.toMatchObject({ code: "NO_ACTIVE_ASSIGNMENT", statusCode: 409 });
  });

  it("rejects reassignment outside ASSIGNED status", async () => {
    vi.mocked(assignmentRepository.findRequestForAssignment).mockResolvedValue({
      ...requestRecord,
      status: "IN_PROGRESS",
    } as never);
    await expect(
      reassignRequest(subjects.coordinator, requestId, { ...assignInput, reason: "Reason text" }, meta),
    ).rejects.toMatchObject({ code: "REQUEST_NOT_REASSIGNABLE" });
  });

  it("rejects an unchanged technician and team", async () => {
    await expect(
      reassignRequest(subjects.coordinator, requestId, { ...assignInput, reason: "Reason text" }, meta),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_UNCHANGED" });
  });

  it("rejects a concurrent reassignment", async () => {
    vi.mocked(assignmentRepository.updateMany).mockResolvedValue({ count: 0 } as never);
    await expect(
      reassignRequest(
        subjects.coordinator,
        requestId,
        { ...assignInput, assignedToUserId: otherTechnicianId, reason: "Reason text" },
        meta,
      ),
    ).rejects.toMatchObject({ code: "ASSIGNMENT_CONFLICT" });
  });

  it("denies non-coordinators", async () => {
    for (const key of ["student", "technician", "supervisor", "management", "systemAdmin"] as const) {
      await expect(
        reassignRequest(subjects[key], requestId, { ...assignInput, reason: "Reason text" }, meta),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
  });
});
