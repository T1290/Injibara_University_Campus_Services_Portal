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
  requestRepository: { findAccessContextById: vi.fn() },
}));

import { assignmentRepository } from "../../src/repositories/assignment.repository";
import { requestRepository } from "../../src/repositories/request.repository";
import {
  getAssignment,
  getAssignmentHistory,
  getMyAssignments,
  listAssignments,
  listRequestAssignments,
  type AssignmentSubject,
} from "../../src/services/assignment.service";
import { assignmentListQuerySchema } from "../../src/validators/assignment.validator";

const assignmentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const teamId = "11111111-1111-4111-8111-111111111111";
const technicianId = "22222222-2222-4222-8222-222222222222";
const otherTechnicianId = "33333333-3333-4333-8333-333333333333";

const subjects: Record<string, AssignmentSubject> = {
  student: { userId: "student-1", roles: ["STUDENT"] },
  otherStudent: { userId: "student-2", roles: ["STUDENT"] },
  coordinator: { userId: "coordinator-1", roles: ["COORDINATOR"] },
  technician: { userId: technicianId, roles: ["TECHNICIAN"] },
  supervisor: { userId: "supervisor-1", roles: ["SUPERVISOR"] },
  management: { userId: "management-1", roles: ["MANAGEMENT"] },
  systemAdmin: { userId: "system-admin-1", roles: ["SYSTEM_ADMIN"] },
};

const assignmentSummary = {
  id: assignmentId,
  requestId,
  status: "ACTIVE",
  assignedToUser: { id: technicianId, fullName: "Tech One", department: null },
  serviceTeam: { id: teamId, name: "Water Services" },
  assignedByUser: { id: "coordinator-1", fullName: "Coordinator One" },
  request: {
    id: requestId,
    referenceNumber: "INU-2026-000001",
    requester: { id: "student-1", fullName: "Student One" },
  },
};

function historyEntry(overrides: Record<string, unknown> = {}) {
  return {
    id: "h1",
    status: "ACTIVE",
    reason: null,
    assignmentNote: null,
    assignedAt: new Date("2026-01-01T10:00:00Z"),
    acceptedAt: null,
    completedAt: null,
    unassignedAt: null,
    assignedToUser: { id: technicianId, fullName: "Tech One", department: null },
    serviceTeam: { id: teamId, name: "Water Services" },
    assignedByUser: { id: "coordinator-1", fullName: "Coordinator One" },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(assignmentRepository.list).mockResolvedValue([] as never);
  vi.mocked(assignmentRepository.count).mockResolvedValue(0);
  vi.mocked(assignmentRepository.findById).mockResolvedValue(assignmentSummary as never);
  vi.mocked(assignmentRepository.listHistoryByRequest).mockResolvedValue([] as never);
});

describe("listAssignments", () => {
  it.each(["coordinator", "supervisor", "systemAdmin"] as const)(
    "gives %s full assignment read scope",
    async (key) => {
      await listAssignments(subjects[key], assignmentListQuerySchema.parse({}));
      expect(assignmentRepository.list).toHaveBeenLastCalledWith({ AND: [{}] }, 0, 20);
    },
  );

  it("scopes technicians to their own assignments", async () => {
    await listAssignments(subjects.technician, assignmentListQuerySchema.parse({}));
    expect(assignmentRepository.list).toHaveBeenCalledWith(
      { AND: [{ assignedToUserId: technicianId }] },
      0,
      20,
    );
  });

  it("scopes requesters to assignments on their own requests", async () => {
    await listAssignments(subjects.student, assignmentListQuerySchema.parse({}));
    expect(assignmentRepository.list).toHaveBeenCalledWith(
      { AND: [{ request: { requesterId: "student-1" } }] },
      0,
      20,
    );
  });

  it("denies management", async () => {
    await expect(
      listAssignments(subjects.management, assignmentListQuerySchema.parse({})),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("applies filters and pagination", async () => {
    const query = assignmentListQuerySchema.parse({
      page: "2",
      pageSize: "10",
      status: "ACTIVE",
      teamId,
      requestId,
      technicianId,
      q: "INU-2026",
    });

    await listAssignments(subjects.coordinator, query);

    const where = vi.mocked(assignmentRepository.list).mock.calls[0][0] as {
      AND: unknown[];
    };
    expect(where.AND).toHaveLength(6);
    expect(where.AND[1]).toEqual({ status: "ACTIVE" });
    expect(where.AND[2]).toEqual({ serviceTeamId: teamId });
    expect(where.AND[3]).toEqual({ requestId });
    expect(where.AND[4]).toEqual({ assignedToUserId: technicianId });
    expect(assignmentRepository.list).toHaveBeenCalledWith(expect.anything(), 10, 10);
  });

  it("prevents a technician from filtering by another technician", async () => {
    await expect(
      listAssignments(
        subjects.technician,
        assignmentListQuerySchema.parse({ technicianId: otherTechnicianId }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    await listAssignments(
      subjects.technician,
      assignmentListQuerySchema.parse({ technicianId }),
    );
    expect(assignmentRepository.list).toHaveBeenCalled();
  });
});

describe("getMyAssignments", () => {
  it("returns only the technician's assignments", async () => {
    await getMyAssignments(subjects.technician, assignmentListQuerySchema.parse({ status: "ACTIVE" }));

    expect(assignmentRepository.list).toHaveBeenCalledWith(
      { AND: [{ assignedToUserId: technicianId }, { status: "ACTIVE" }] },
      0,
      20,
    );
  });

  it("denies non-technicians", async () => {
    await expect(
      getMyAssignments(subjects.coordinator, assignmentListQuerySchema.parse({})),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("getAssignment", () => {
  it.each(["student", "coordinator", "technician", "supervisor", "systemAdmin"] as const)(
    "allows %s access according to scope",
    async (key) => {
      await expect(getAssignment(subjects[key], assignmentId)).resolves.toBe(assignmentSummary);
    },
  );

  it("blocks another requester and another technician (IDOR)", async () => {
    await expect(getAssignment(subjects.otherStudent, assignmentId)).rejects.toMatchObject({
      statusCode: 403,
    });

    const otherTech = { userId: otherTechnicianId, roles: ["TECHNICIAN"] as const };
    await expect(getAssignment(otherTech, assignmentId)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("denies management and reports missing assignments", async () => {
    await expect(getAssignment(subjects.management, assignmentId)).rejects.toMatchObject({
      statusCode: 403,
    });

    vi.mocked(assignmentRepository.findById).mockResolvedValue(null);
    await expect(getAssignment(subjects.technician, assignmentId)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});

describe("assignment history", () => {
  beforeEach(() => {
    vi.mocked(assignmentRepository.findForAccess).mockResolvedValue({
      id: assignmentId,
      requestId,
      assignedToUserId: technicianId,
      request: { requesterId: "student-1" },
    } as never);
  });

  it("returns decorated chronological history for oversight", async () => {
    vi.mocked(assignmentRepository.listHistoryByRequest).mockResolvedValue([
      historyEntry({ id: "h1", status: "REASSIGNED", assignedAt: new Date("2026-01-01") }),
      historyEntry({ id: "h2", status: "ACTIVE", acceptedAt: new Date("2026-01-02") }),
    ] as never);

    const history = await getAssignmentHistory(subjects.coordinator, assignmentId);

    expect(history.map((entry) => entry.action)).toEqual(["REASSIGNED", "ACCEPTED"]);
  });

  it("filters history to the technician's own records", async () => {
    vi.mocked(assignmentRepository.listHistoryByRequest).mockResolvedValue([
      historyEntry({ id: "h1", assignedToUser: { id: otherTechnicianId, fullName: "Tech Two" } }),
      historyEntry({ id: "h2", assignedToUser: { id: technicianId, fullName: "Tech One" } }),
    ] as never);

    const history = await getAssignmentHistory(subjects.technician, assignmentId);
    expect(history).toHaveLength(1);
    expect(history[0].id).toBe("h2");
  });

  it("keeps all records visible to the owning requester", async () => {
    vi.mocked(assignmentRepository.listHistoryByRequest).mockResolvedValue([
      historyEntry({ id: "h1", assignedToUser: { id: otherTechnicianId } }),
      historyEntry({ id: "h2", assignedToUser: { id: technicianId } }),
    ] as never);

    const history = await getAssignmentHistory(subjects.student, assignmentId);
    expect(history).toHaveLength(2);
  });

  it("denies unauthorized users and reports missing assignments", async () => {
    await expect(
      getAssignmentHistory(subjects.otherStudent, assignmentId),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(assignmentRepository.findForAccess).mockResolvedValue(null);
    await expect(
      getAssignmentHistory(subjects.technician, assignmentId),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("listRequestAssignments", () => {
  beforeEach(() => {
    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue({
      id: requestId,
      requesterId: "student-1",
      currentAssigneeId: technicianId,
      assignments: [{ assignedToUserId: technicianId }],
    } as never);
    vi.mocked(assignmentRepository.listHistoryByRequest).mockResolvedValue([
      historyEntry({ id: "h1" }),
    ] as never);
  });

  it("allows the owning requester and coordinator", async () => {
    await expect(listRequestAssignments(subjects.student, requestId)).resolves.toHaveLength(1);
    await expect(listRequestAssignments(subjects.coordinator, requestId)).resolves.toHaveLength(1);
  });

  it("allows the assigned technician but filters to their records", async () => {
    vi.mocked(assignmentRepository.listHistoryByRequest).mockResolvedValue([
      historyEntry({ id: "h1", assignedToUser: { id: otherTechnicianId } }),
      historyEntry({ id: "h2", assignedToUser: { id: technicianId } }),
    ] as never);

    const history = await listRequestAssignments(subjects.technician, requestId);
    expect(history).toHaveLength(1);
    expect(history[0].id).toBe("h2");
  });

  it("denies other requesters, other technicians and management; reports 404", async () => {
    await expect(listRequestAssignments(subjects.otherStudent, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(listRequestAssignments(subjects.management, requestId)).rejects.toMatchObject({
      statusCode: 403,
    });

    vi.mocked(requestRepository.findAccessContextById).mockResolvedValue(null);
    await expect(listRequestAssignments(subjects.student, requestId)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
