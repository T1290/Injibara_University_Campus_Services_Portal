import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../src/repositories/admin.repository", () => ({
  adminRepository: {
    runInTransaction: vi.fn(),
    listUsers: vi.fn(),
    countUsers: vi.fn(),
    findUserById: vi.fn(),
    findUserSecurityState: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    updateUserStatus: vi.fn(),
    bumpTokenVersion: vi.fn(),
    countActiveUsersWithRole: vi.fn(),
    findRolesByCodes: vi.fn(),
    listRoles: vi.fn(),
    replaceUserRoles: vi.fn(),
    listActiveResetCodes: vi.fn(),
    listRecentAuditsForUser: vi.fn(),
    listAuditLogs: vi.fn(),
    countAuditLogs: vi.fn(),
    listCategories: vi.fn(),
    findCategoryById: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    listLocations: vi.fn(),
    findLocationById: vi.fn(),
    createLocation: vi.fn(),
    updateLocation: vi.fn(),
    listTeams: vi.fn(),
    findTeamById: vi.fn(),
    createTeam: vi.fn(),
    updateTeam: vi.fn(),
    findTechniciansByIds: vi.fn(),
    upsertMembership: vi.fn(),
    deactivateMemberships: vi.fn(),
    getOverviewData: vi.fn(),
  },
}));

vi.mock("../../src/services/audit.service", () => ({ recordAudit: vi.fn() }));

import { createApp } from "../../src/app";
import { adminRepository } from "../../src/repositories/admin.repository";
import { recordAudit } from "../../src/services/audit.service";
import { auditLogListQuerySchema } from "../../src/validators/admin.validator";
import {
  createCategory,
  createLocation,
  createTeam,
  createUser,
  getOverview,
  getUserDetail,
  listAuditLogs,
  listUsers,
  updateCategory,
  updateTeamMembers,
  updateUser,
  updateUserRoles,
  updateUserStatus,
  type AdminSubject,
} from "../../src/services/admin.service";

const userId = "11111111-1111-4111-8111-111111111111";
const actorId = "22222222-2222-4222-8222-222222222222";
const teamId = "33333333-3333-4333-8333-333333333333";
const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };

const actor: AdminSubject = { userId: actorId, roles: ["SYSTEM_ADMIN"] };

const userRecord = {
  id: userId,
  universityId: "INU-0001",
  email: "user@inu.edu.et",
  fullName: "User One",
  phoneNumber: null,
  department: null,
  status: "ACTIVE",
  isEmailVerified: false,
  lastLoginAt: null,
  passwordChangedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  roles: [{ role: { id: "r1", code: "STUDENT", name: "Student" }, assignedAt: new Date() }],
};

const securityState = {
  id: userId,
  status: "ACTIVE",
  roles: [{ role: { code: "SYSTEM_ADMIN" } }],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(adminRepository.runInTransaction).mockImplementation(
    ((work: (tx: unknown) => Promise<unknown>) => work({})) as never,
  );
  vi.mocked(adminRepository.listUsers).mockResolvedValue([] as never);
  vi.mocked(adminRepository.countUsers).mockResolvedValue(0);
  vi.mocked(adminRepository.findUserById).mockResolvedValue(userRecord as never);
  vi.mocked(adminRepository.findUserSecurityState).mockResolvedValue(securityState as never);
  vi.mocked(adminRepository.countActiveUsersWithRole).mockResolvedValue(2);
  vi.mocked(adminRepository.findRolesByCodes).mockResolvedValue([
    { id: "r1", code: "STUDENT", name: "Student" },
  ] as never);
  vi.mocked(adminRepository.createUser).mockResolvedValue({ id: userId } as never);
  vi.mocked(adminRepository.updateUser).mockResolvedValue(userRecord as never);
  vi.mocked(adminRepository.updateUserStatus).mockResolvedValue(userRecord as never);
  vi.mocked(adminRepository.listActiveResetCodes).mockResolvedValue([] as never);
  vi.mocked(adminRepository.listRecentAuditsForUser).mockResolvedValue([] as never);
  vi.mocked(adminRepository.listRoles).mockResolvedValue([] as never);
  vi.mocked(adminRepository.listCategories).mockResolvedValue([] as never);
  vi.mocked(adminRepository.listLocations).mockResolvedValue([] as never);
  vi.mocked(adminRepository.listTeams).mockResolvedValue([] as never);
});

describe("user administration", () => {
  it("lists users with search, role and status filters plus pagination", async () => {
    await listUsers({ page: 2, pageSize: 10, q: "abc", role: "STUDENT", status: "ACTIVE" });

    expect(adminRepository.listUsers).toHaveBeenCalledWith(
      {
        archivedAt: null,
        status: "ACTIVE",
        roles: { some: { isActive: true, role: { code: "STUDENT" } } },
        OR: [
          { fullName: { contains: "abc", mode: "insensitive" } },
          { email: { contains: "abc", mode: "insensitive" } },
          { universityId: { contains: "abc", mode: "insensitive" } },
          { department: { contains: "abc", mode: "insensitive" } },
        ],
      },
      10,
      10,
    );
  });

  it("returns safe user details with reset codes and audits", async () => {
    vi.mocked(adminRepository.listActiveResetCodes).mockResolvedValue([
      { id: "code-1", createdAt: new Date(), expiresAt: new Date() },
    ] as never);
    const detail = await getUserDetail(userId);

    expect(detail.user).toMatchObject({ id: userId, roles: [{ code: "STUDENT", name: "Student" }] });
    expect(detail.user).not.toHaveProperty("passwordHash");
    expect(detail.activeResetCodes).toHaveLength(1);
  });

  it("returns 404 for a missing user", async () => {
    vi.mocked(adminRepository.findUserById).mockResolvedValue(null);
    await expect(getUserDetail(userId)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("creates a user with a hashed password, roles and audit", async () => {
    await createUser(
      actor,
      {
        fullName: "User One",
        email: "user@inu.edu.et",
        password: "StrongPass1",
        universityId: "INU1700999",
        status: "ACTIVE",
        roleCodes: ["STUDENT"],
      },
      meta,
    );

    const data = vi.mocked(adminRepository.createUser).mock.calls[0][1];
    expect(data.passwordHash).toMatch(/^\$2/);
    expect(data.passwordHash).not.toBe("StrongPass1");
    expect(data.mustChangePassword).toBe(false);
    expect(data.temporaryPasswordExpiresAt).toBeNull();
    expect(adminRepository.replaceUserRoles).toHaveBeenCalled();
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "USER_ACCOUNT_CREATED", newValues: expect.not.objectContaining({ password: expect.anything() }) }),
    );
  });

  it("rejects unknown roles on creation", async () => {
    vi.mocked(adminRepository.findRolesByCodes).mockResolvedValue([] as never);
    await expect(
      createUser(
        actor,
        { fullName: "User One", email: "user@inu.edu.et", password: "StrongPass1", universityId: "INU1700999", status: "ACTIVE", roleCodes: ["STUDENT"] },
        meta,
      ),
    ).rejects.toMatchObject({ code: "UNKNOWN_ROLE" });
  });

  it("rejects changes to another user's official identity fields", async () => {
    await expect(updateUser(actor, userId, { email: "new@inu.edu.et" }, meta)).rejects.toMatchObject(
      { code: "IDENTITY_FIELD_PROTECTED" },
    );
    await expect(updateUser(actor, userId, { fullName: "Renamed User" }, meta)).rejects.toMatchObject(
      { code: "IDENTITY_FIELD_PROTECTED" },
    );
    expect(adminRepository.updateUser).not.toHaveBeenCalled();
  });

  it("updates permitted profile fields and records an audit entry", async () => {
    await updateUser(actor, userId, { department: "ICT Services" }, meta);

    expect(adminRepository.updateUser).toHaveBeenCalledWith(
      {},
      userId,
      expect.objectContaining({ department: "ICT Services" }),
    );
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "USER_UPDATED" }));
  });

  it("rejects a no-op profile update", async () => {
    await expect(updateUser(actor, userId, { department: null }, meta)).rejects.toMatchObject({
      code: "NOTHING_TO_UPDATE",
    });
  });

  it("blocks self status changes and protects the last system administrator", async () => {
    await expect(
      updateUserStatus({ userId, roles: ["SYSTEM_ADMIN"] }, userId, "INACTIVE", meta),
    ).rejects.toMatchObject({ code: "SELF_MODIFICATION_FORBIDDEN" });

    vi.mocked(adminRepository.countActiveUsersWithRole).mockResolvedValue(0);
    await expect(updateUserStatus(actor, userId, "INACTIVE", meta)).rejects.toMatchObject({
      code: "LAST_SYSTEM_ADMIN",
      statusCode: 409,
    });
  });

  it("deactivates an account and audits it", async () => {
    await updateUserStatus(actor, userId, "INACTIVE", meta);
    expect(adminRepository.updateUserStatus).toHaveBeenCalledWith({}, userId, "INACTIVE");
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "USER_DEACTIVATED" }));
  });

  it("blocks self role changes and protects the last system administrator", async () => {
    await expect(
      updateUserRoles({ userId, roles: ["SYSTEM_ADMIN"] }, userId, ["STUDENT"], meta),
    ).rejects.toMatchObject({ code: "SELF_MODIFICATION_FORBIDDEN" });

    vi.mocked(adminRepository.countActiveUsersWithRole).mockResolvedValue(0);
    await expect(updateUserRoles(actor, userId, ["STUDENT"], meta)).rejects.toMatchObject({
      code: "LAST_SYSTEM_ADMIN",
    });
  });

  it("replaces roles, revokes tokens and audits additions/removals", async () => {
    vi.mocked(adminRepository.findRolesByCodes).mockResolvedValue([
      { id: "r1", code: "STUDENT", name: "Student" },
      { id: "r2", code: "COORDINATOR", name: "Service Desk Coordinator" },
    ] as never);

    await updateUserRoles(actor, userId, ["STUDENT", "COORDINATOR"], meta);

    expect(adminRepository.replaceUserRoles).toHaveBeenCalled();
    expect(adminRepository.bumpTokenVersion).toHaveBeenCalledWith({}, userId);
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "USER_ROLE_ASSIGNED", newValues: { roleCodes: ["STUDENT", "COORDINATOR"] } }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "USER_ROLE_REMOVED", oldValues: { roleCodes: ["SYSTEM_ADMIN"] } }),
    );
  });

  it("rejects unknown roles on assignment", async () => {
    vi.mocked(adminRepository.findRolesByCodes).mockResolvedValue([] as never);
    await expect(updateUserRoles(actor, userId, ["STUDENT"], meta)).rejects.toMatchObject({
      code: "UNKNOWN_ROLE",
    });
  });
});

describe("reference-data administration", () => {
  it("creates and updates a category with audit", async () => {
    vi.mocked(adminRepository.createCategory).mockResolvedValue({ id: "c1", code: "WATER", name: "Water", isActive: true } as never);
    await createCategory(actor, { code: "WATER", name: "Water" }, meta);
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "SERVICE_CATEGORY_CREATED" }));

    vi.mocked(adminRepository.findCategoryById).mockResolvedValue({ id: "c1", name: "Old", isActive: true, sortOrder: 0 } as never);
    vi.mocked(adminRepository.updateCategory).mockResolvedValue({ id: "c1", name: "New", isActive: false, sortOrder: 1 } as never);
    await updateCategory(actor, "c1", { name: "New", isActive: false }, meta);
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "SERVICE_CATEGORY_UPDATED" }));
  });

  it("creates a location and rejects updating a missing one", async () => {
    vi.mocked(adminRepository.createLocation).mockResolvedValue({ id: "l1", name: "Block A", isActive: true } as never);
    await createLocation(actor, { name: "Block A" }, meta);
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "SERVICE_LOCATION_CREATED" }));

    vi.mocked(adminRepository.findLocationById).mockResolvedValue(null);
    await expect(updateLocationSafe("missing")).rejects.toMatchObject({ statusCode: 404 });
  });

  async function updateLocationSafe(id: string) {
    const { updateLocation } = await import("../../src/services/admin.service");
    return updateLocation(actor, id, { name: "New" }, meta);
  }

  it("validates team category and members", async () => {
    vi.mocked(adminRepository.findCategoryById).mockResolvedValue(null);
    await expect(
      createTeam(actor, { name: "Team", categoryId: teamId }, meta),
    ).rejects.toMatchObject({ code: "INVALID_CATEGORY" });

    vi.mocked(adminRepository.findTeamById).mockResolvedValue({ id: teamId, name: "Team", memberships: [], categoryId: null, isActive: true, _count: { assignments: 0 } } as never);
    vi.mocked(adminRepository.findTechniciansByIds).mockResolvedValue([{ id: "t1", fullName: "Tech" }] as never);
    await expect(
      updateTeamMembers(actor, teamId, ["t1", "t2"], meta),
    ).rejects.toMatchObject({ code: "INVALID_TECHNICIAN" });
  });

  it("replaces team memberships and audits them", async () => {
    vi.mocked(adminRepository.findTeamById).mockResolvedValue({
      id: teamId,
      name: "Team",
      memberships: [{ technician: { id: "t1" } }],
      categoryId: null,
      isActive: true,
      _count: { assignments: 0 },
    } as never);
    vi.mocked(adminRepository.findTechniciansByIds).mockResolvedValue([{ id: "t2" }] as never);

    await updateTeamMembers(actor, teamId, ["t2"], meta);

    expect(adminRepository.upsertMembership).toHaveBeenCalledWith({}, teamId, "t2");
    expect(adminRepository.deactivateMemberships).toHaveBeenCalledWith({}, teamId, ["t2"]);
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ entityType: "ServiceTeamMembership" }),
    );
  });
});

describe("overview", () => {
  it("builds summary and chart payloads", async () => {
    vi.mocked(adminRepository.getOverviewData).mockResolvedValue({
      summary: {
        totalUsers: 5,
        activeUsers: 4,
        inactiveUsers: 1,
        suspendedUsers: 0,
        totalRequests: 2,
        pendingRequests: 1,
        inProgressRequests: 1,
        completedRequests: 0,
        rejectedRequests: 0,
        totalCategories: 1,
        activeCategories: 1,
        totalTeams: 1,
        activeTeams: 1,
        totalLocations: 1,
        activeLocations: 1,
        publishedNotices: 0,
        totalAuditLogs: 3,
      },
      requestsByStatus: [{ status: "SUBMITTED", _count: { _all: 1 } }],
      requestsByPriority: [{ priority: "HIGH", _count: { _all: 1 } }],
      categoryRows: [{ id: "c1", name: "Water" }],
      categoryTotals: [{ categoryId: "c1", _count: { _all: 2 } }],
      categoryResolved: [{ categoryId: "c1", _count: { _all: 1 } }],
      recentRequests: [
        { submittedAt: new Date(), resolvedAt: null },
      ],
    } as never);

    const overview = await getOverview();

    expect(overview.summary.totalUsers).toBe(5);
    expect(overview.charts.requestsByStatus).toEqual([{ status: "SUBMITTED", count: 1 }]);
    expect(overview.charts.requestsByPriority).toEqual([{ priority: "HIGH", count: 1 }]);
    expect(overview.charts.categoryPerformance).toEqual([
      { id: "c1", name: "Water", total: 2, resolved: 1 },
    ]);
    expect(overview.charts.monthlyActivity).toHaveLength(6);
  });
});

describe("audit log listing", () => {
  it("includes the full UTC day when the end date is a calendar day", async () => {
    vi.mocked(adminRepository.listAuditLogs).mockResolvedValue([] as never);
    vi.mocked(adminRepository.countAuditLogs).mockResolvedValue(0);

    await listAuditLogs(
      auditLogListQuerySchema.parse({
        from: "2026-03-01",
        to: "2026-03-15",
      }),
    );

    const where = vi.mocked(adminRepository.listAuditLogs).mock.calls[0][0] as {
      createdAt: { gte: Date; lte: Date };
    };
    expect(where.createdAt.gte.toISOString()).toBe("2026-03-01T00:00:00.000Z");
    expect(where.createdAt.lte.toISOString()).toBe("2026-03-15T23:59:59.999Z");
  });

  it("keeps an exact timestamp end bound", async () => {
    vi.mocked(adminRepository.listAuditLogs).mockResolvedValue([] as never);
    vi.mocked(adminRepository.countAuditLogs).mockResolvedValue(0);

    await listAuditLogs(
      auditLogListQuerySchema.parse({
        to: "2026-03-15T08:30:00.000Z",
      }),
    );

    const where = vi.mocked(adminRepository.listAuditLogs).mock.calls[0][0] as {
      createdAt: { lte: Date };
    };
    expect(where.createdAt.lte.toISOString()).toBe("2026-03-15T08:30:00.000Z");
  });
});

describe("admin route protection", () => {
  const app = createApp();

  it.each([
    ["get", "/api/v1/admin/overview"],
    ["get", "/api/v1/admin/users"],
    ["get", "/api/v1/admin/roles"],
    ["get", "/api/v1/admin/audit-logs"],
    ["get", "/api/v1/admin/categories"],
    ["get", "/api/v1/admin/teams"],
    ["get", "/api/v1/admin/locations"],
    ["get", "/api/v1/admin/requests"],
  ] as const)("rejects unauthenticated %s %s", async (method, path) => {
    const response = method === "get" ? await request(app).get(path) : await request(app).post(path);
    expect(response.status).toBe(401);
  });
});
