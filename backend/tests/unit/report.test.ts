import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../src/repositories/report.repository", () => ({
  reportRepository: {
    listDetailRequests: vi.fn(),
    countDetailRequests: vi.fn(),
    averageFeedbackRating: vi.fn(),
    activeAssignmentsByRole: vi.fn(),
    getDataset: vi.fn(),
  },
  REPORT_OPEN_STATUSES: [
    "SUBMITTED",
    "UNDER_REVIEW",
    "AWAITING_INFORMATION",
    "ASSIGNED",
    "IN_PROGRESS",
    "ESCALATED",
    "REOPENED",
  ],
}));

import { createApp } from "../../src/app";
import { reportRepository } from "../../src/repositories/report.repository";
import { hasAnyPermission, PERMISSIONS } from "../../src/constants/permissions";
import {
  computeCompletionRate,
  computeResolutionRate,
  escapeCsvCell,
  getAdminReport,
  getAssignmentReport,
  getOverview,
  getRequestReport,
  getTechnicianPerformance,
  toCsv,
} from "../../src/services/report.service";

function dataset(overrides: Record<string, unknown> = {}) {
  return {
    total: 0,
    byStatus: [],
    byPriority: [],
    byCategory: [],
    byLocation: [],
    byTeam: [],
    durationRows: [],
    assignmentStatus: [],
    activeByTechnician: [],
    unassignedActive: 0,
    assignmentRows: [],
    resolutionStatus: [],
    resolutionRows: [],
    monthlyRows: [],
    categoryStatus: [],
    teamStatus: [],
    categories: [],
    locations: [],
    teams: [],
    technicians: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(reportRepository.getDataset).mockResolvedValue(dataset() as never);
  vi.mocked(reportRepository.listDetailRequests).mockResolvedValue([] as never);
  vi.mocked(reportRepository.countDetailRequests).mockResolvedValue(0);
  vi.mocked(reportRepository.averageFeedbackRating).mockResolvedValue({ _avg: { rating: 4.25 } } as never);
  vi.mocked(reportRepository.activeAssignmentsByRole).mockResolvedValue([] as never);
});

describe("report calculations", () => {
  it("computes completion and resolution rates safely", () => {
    expect(computeCompletionRate(3, 9)).toBe(33.3);
    expect(computeResolutionRate(5, 9)).toBe(55.6);
    expect(computeCompletionRate(0, 0)).toBe(0);
    expect(computeResolutionRate(0, 0)).toBe(0);
  });

  it("summarises an empty dataset without misleading averages", async () => {
    const overview = await getOverview({});
    expect(overview.summary.totalRequests).toBe(0);
    expect(overview.summary.averageResolutionHours).toBeNull();
    expect(overview.summary.completionRatePercent).toBe(0);
    expect(overview.trends).toHaveLength(6);
  });

  it("derives status counts, averages and rates from the dataset", async () => {
    vi.mocked(reportRepository.getDataset).mockResolvedValue(
      dataset({
        total: 10,
        byStatus: [
          { status: "RESOLVED", _count: { _all: 2 } },
          { status: "CLOSED", _count: { _all: 3 } },
          { status: "CANCELLED", _count: { _all: 1 } },
          { status: "IN_PROGRESS", _count: { _all: 4 } },
        ],
        durationRows: [
          { submittedAt: new Date("2026-01-01T00:00:00Z"), resolvedAt: new Date("2026-01-01T02:00:00Z"), closedAt: null, categoryId: "c1", currentTeamId: "t1" },
          { submittedAt: new Date("2026-01-01T00:00:00Z"), resolvedAt: new Date("2026-01-01T04:00:00Z"), closedAt: null, categoryId: "c1", currentTeamId: "t1" },
        ],
        byCategory: [{ categoryId: "c1", _count: { _all: 6 } }],
        byLocation: [{ campusLocationId: null, _count: { _all: 2 } }],
        categories: [{ id: "c1", name: "Water Supply" }],
      }) as never,
    );

    const overview = await getOverview({});

    expect(overview.summary.totalRequests).toBe(10);
    expect(overview.summary.completionRatePercent).toBe(33.3);
    expect(overview.summary.resolutionRatePercent).toBe(55.6);
    expect(overview.summary.averageResolutionHours).toBe(3);
    expect(overview.summary.cancelled).toBe(1);
    expect(overview.summary.pendingRequests).toBe(0);
    expect(overview.distributions.byCategory[0]).toEqual({ id: "c1", name: "Water Supply", count: 6 });
    expect(overview.distributions.byLocation[0].name).toBe("Unspecified location");
  });

  it("paginates the detailed request report", async () => {
    vi.mocked(reportRepository.countDetailRequests).mockResolvedValue(35);
    const result = await getRequestReport({ page: 2, pageSize: 10 });
    expect(reportRepository.listDetailRequests).toHaveBeenCalledWith(expect.anything(), 10, 10);
    expect(result.pagination).toEqual({ page: 2, pageSize: 10, total: 35, totalPages: 4 });
  });
});

describe("oversight and performance reports", () => {
  it("reports assignment workload without ranking", async () => {
    vi.mocked(reportRepository.getDataset).mockResolvedValue(
      dataset({
        assignmentStatus: [{ status: "ACTIVE", _count: { _all: 2 } }],
        activeByTechnician: [{ assignedToUserId: "tech-1", _count: { _all: 2 } }],
        technicians: [{ id: "tech-1", fullName: "Tech One", department: null }],
        assignmentRows: [
          { id: "a1", assignedToUserId: "tech-1", status: "ACTIVE", assignedAt: new Date("2026-01-01T00:00:00Z"), acceptedAt: new Date("2026-01-01T01:00:00Z"), completedAt: null, unassignedAt: null, request: { id: "r1", status: "IN_PROGRESS", submittedAt: new Date(), resolvedAt: null } },
        ],
        unassignedActive: 3,
      }) as never,
    );

    const assignments = await getAssignmentReport({});
    expect(assignments.activeAssignments).toBe(2);
    expect(assignments.unassignedActiveRequests).toBe(3);
    expect(assignments.averageAcceptanceHours).toBe(1);
    expect(assignments.technicianWorkload[0]).toMatchObject({ technicianId: "tech-1", activeAssignments: 2 });

    const performance = await getTechnicianPerformance({});
    expect(performance.note).toMatch(/not a ranking/i);
    expect(performance.technicians[0]).toMatchObject({ assigned: 1, accepted: 1, active: 1 });
    expect(performance.technicians[0].averageResolutionHours).toBeNull();
  });

  it("shapes the admin report contract used by the frontend", async () => {
    vi.mocked(reportRepository.getDataset).mockResolvedValue(
      dataset({
        total: 4,
        byStatus: [
          { status: "RESOLVED", _count: { _all: 1 } },
          { status: "CLOSED", _count: { _all: 1 } },
          { status: "SUBMITTED", _count: { _all: 2 } },
        ],
        byPriority: [{ priority: "HIGH", _count: { _all: 1 } }],
        categoryStatus: [
          { categoryId: "c1", status: "SUBMITTED", _count: { _all: 1 } },
          { categoryId: "c1", status: "RESOLVED", _count: { _all: 1 } },
        ],
        teamStatus: [{ currentTeamId: "t1", status: "IN_PROGRESS", _count: { _all: 1 } }],
        categories: [{ id: "c1", name: "Water" }],
        teams: [{ id: "t1", name: "Water Team" }],
      }) as never,
    );

    const report = await getAdminReport({});

    expect(report.metrics.totalRequests).toBe(4);
    expect(report.metrics.resolvedRequests).toBe(2);
    expect(report.metrics.resolutionRatePercent).toBe(50);
    expect(report.metrics.averageRating).toBe(4.3);
    expect(report.byCategory[0]).toMatchObject({ id: "c1", total: 2, open: 1, resolved: 1 });
    expect(report.byTeam[0]).toMatchObject({ id: "t1", active: 1 });
    expect(report.byStatus).toContainEqual({ status: "SUBMITTED", count: 2 });
    expect(report.byPriority).toEqual([{ priority: "HIGH", count: 1 }]);
  });
});

describe("CSV export", () => {
  it("escapes quotes, commas and newlines", () => {
    expect(escapeCsvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(new Date("2026-01-01T00:00:00Z"))).toBe("2026-01-01T00:00:00.000Z");
  });

  it("neutralises spreadsheet formulas", () => {
    expect(escapeCsvCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-1+2")).toBe("'-1+2");
    expect(escapeCsvCell("@import")).toBe("'@import");
  });

  it("builds a CSV with headers and rows", () => {
    const csv = toCsv(["A", "B"], [[1, "x,y"], [2, "z"]]);
    expect(csv).toBe('A,B\r\n1,"x,y"\r\n2,z');
  });
});

describe("report permissions for all eight roles", () => {
  const reportPermissions = [
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.REPORT_READ_OPERATIONAL,
    PERMISSIONS.REPORT_READ_MANAGEMENT,
    PERMISSIONS.ADMIN_REPORTS,
  ];

  it.each([
    ["STUDENT", false],
    ["INSTRUCTOR", false],
    ["ADMIN_STAFF", false],
    ["COORDINATOR", true],
    ["TECHNICIAN", false],
    ["SUPERVISOR", true],
    ["MANAGEMENT", true],
    ["SYSTEM_ADMIN", true],
  ] as const)("report access for %s is %s", (role, expected) => {
    expect(hasAnyPermission([role], reportPermissions)).toBe(expected);
  });

  it("rejects unauthenticated report access", async () => {
    const response = await request(createApp()).get("/api/v1/reports/overview");
    expect(response.status).toBe(401);
  });
});
