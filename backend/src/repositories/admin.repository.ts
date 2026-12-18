import { AssignmentStatus, Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

const roleSummarySelect = {
  role: { select: { id: true, code: true, name: true } },
  assignedAt: true,
} satisfies Prisma.UserRoleSelect;

export const adminUserSelect = {
  id: true,
  userCode: true,
  universityId: true,
  email: true,
  fullName: true,
  phoneNumber: true,
  department: true,
  status: true,
  isEmailVerified: true,
  mustChangePassword: true,
  lastLoginAt: true,
  passwordChangedAt: true,
  createdAt: true,
  updatedAt: true,
  roles: { where: { isActive: true }, select: roleSummarySelect },
} satisfies Prisma.UserSelect;

export type AdminUserRecord = Prisma.UserGetPayload<{ select: typeof adminUserSelect }>;

const auditLogSelect = {
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  description: true,
  oldValues: true,
  newValues: true,
  createdAt: true,
  actorUser: { select: { id: true, fullName: true, email: true } },
  targetUser: { select: { id: true, fullName: true, email: true } },
} satisfies Prisma.AuditLogSelect;

const teamAdminSelect = {
  id: true,
  name: true,
  description: true,
  categoryId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, code: true, name: true } },
  memberships: {
    where: { isActive: true },
    select: {
      id: true,
      technician: { select: { id: true, fullName: true, email: true, department: true } },
    },
    orderBy: { createdAt: "asc" },
  },
  _count: { select: { assignments: { where: { status: AssignmentStatus.ACTIVE } } } },
} satisfies Prisma.ServiceTeamSelect;

export type AdminTeamRecord = Prisma.ServiceTeamGetPayload<{ select: typeof teamAdminSelect }>;

export const adminRepository = {
  runInTransaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => work(tx));
  },

  // Users
  listUsers(where: Prisma.UserWhereInput, skip: number, take: number) {
    return prisma.user.findMany({
      where,
      select: adminUserSelect,
      orderBy: [{ fullName: "asc" }, { email: "asc" }],
      skip,
      take,
    });
  },

  countUsers(where: Prisma.UserWhereInput) {
    return prisma.user.count({ where });
  },

  findUserById(userId: string) {
    return prisma.user.findUnique({ where: { id: userId }, select: adminUserSelect });
  },

  findUserSecurityState(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        roles: { where: { isActive: true }, select: { role: { select: { code: true } } } },
      },
    });
  },

  createUser(tx: DbClient, data: Prisma.UserUncheckedCreateInput) {
    return tx.user.create({ data, select: { id: true } });
  },

  updateUser(tx: DbClient, userId: string, data: Prisma.UserUncheckedUpdateInput) {
    return tx.user.update({ where: { id: userId }, data, select: adminUserSelect });
  },

  updateUserStatus(tx: DbClient, userId: string, status: "ACTIVE" | "INACTIVE" | "SUSPENDED") {
    return tx.user.update({
      where: { id: userId },
      data: { status, tokenVersion: { increment: 1 } },
      select: adminUserSelect,
    });
  },

  bumpTokenVersion(tx: DbClient, userId: string) {
    return tx.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  },

  async countActiveUsersWithRole(roleCode: string, excludeUserId?: string) {
    return prisma.user.count({
      where: {
        status: "ACTIVE",
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
        roles: { some: { isActive: true, role: { code: roleCode } } },
      },
    });
  },

  findRolesByCodes(tx: DbClient, roleCodes: string[]) {
    return tx.role.findMany({
      where: { code: { in: roleCodes } },
      select: { id: true, code: true, name: true },
    });
  },

  listRoles() {
    return prisma.role.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        _count: { select: { users: { where: { isActive: true } } } },
      },
      orderBy: { name: "asc" },
    });
  },

  async replaceUserRoles(tx: DbClient, userId: string, roleIds: string[], assignedBy: string) {
    await tx.userRole.deleteMany({ where: { userId } });
    await tx.userRole.createMany({
      data: roleIds.map((roleId) => ({ userId, roleId, assignedBy })),
    });
  },

  listActiveResetCodes(userId: string) {
    return prisma.passwordResetCode.findMany({
      where: { userId, usedAt: null, invalidatedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: "desc" },
    });
  },

  listRecentAuditsForUser(userId: string, take: number) {
    return prisma.auditLog.findMany({
      where: { OR: [{ actorUserId: userId }, { targetUserId: userId }] },
      select: auditLogSelect,
      orderBy: { createdAt: "desc" },
      take,
    });
  },

  listAuditLogs(where: Prisma.AuditLogWhereInput, skip: number, take: number) {
    return prisma.auditLog.findMany({
      where,
      select: auditLogSelect,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
  },

  countAuditLogs(where: Prisma.AuditLogWhereInput) {
    return prisma.auditLog.count({ where });
  },

  // Categories
  listCategories() {
    return prisma.serviceCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  },

  findCategoryById(id: string) {
    return prisma.serviceCategory.findUnique({ where: { id } });
  },

  createCategory(tx: DbClient, data: Prisma.ServiceCategoryUncheckedCreateInput) {
    return tx.serviceCategory.create({ data });
  },

  updateCategory(tx: DbClient, id: string, data: Prisma.ServiceCategoryUpdateInput) {
    return tx.serviceCategory.update({ where: { id }, data });
  },

  // Services
  listServices() {
    return prisma.service.findMany({
      include: {
        category: { select: { id: true, code: true, name: true } },
        _count: { select: { requests: true } },
      },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
    });
  },

  findServiceById(id: string) {
    return prisma.service.findUnique({ where: { id } });
  },

  createService(tx: DbClient, data: Prisma.ServiceUncheckedCreateInput) {
    return tx.service.create({ data });
  },

  updateService(tx: DbClient, id: string, data: Prisma.ServiceUpdateInput) {
    return tx.service.update({ where: { id }, data });
  },

  // Locations
  listLocations() {
    return prisma.campusLocation.findMany({ orderBy: { name: "asc" } });
  },

  findLocationById(id: string) {
    return prisma.campusLocation.findUnique({ where: { id } });
  },

  createLocation(tx: DbClient, data: Prisma.CampusLocationUncheckedCreateInput) {
    return tx.campusLocation.create({ data });
  },

  updateLocation(tx: DbClient, id: string, data: Prisma.CampusLocationUpdateInput) {
    return tx.campusLocation.update({ where: { id }, data });
  },

  // Teams and memberships
  listTeams(): Promise<AdminTeamRecord[]> {
    return prisma.serviceTeam.findMany({ select: teamAdminSelect, orderBy: { name: "asc" } });
  },

  findTeamById(id: string): Promise<AdminTeamRecord | null> {
    return prisma.serviceTeam.findUnique({ where: { id }, select: teamAdminSelect });
  },

  createTeam(tx: DbClient, data: Prisma.ServiceTeamUncheckedCreateInput) {
    return tx.serviceTeam.create({ data, select: { id: true } });
  },

  updateTeam(tx: DbClient, id: string, data: Prisma.ServiceTeamUpdateInput) {
    return tx.serviceTeam.update({ where: { id }, data, select: { id: true } });
  },

  findTechniciansByIds(technicianIds: string[]) {
    return prisma.user.findMany({
      where: {
        id: { in: technicianIds },
        status: "ACTIVE",
        roles: { some: { isActive: true, role: { code: "TECHNICIAN" } } },
      },
      select: { id: true, fullName: true },
    });
  },

  upsertMembership(tx: DbClient, teamId: string, technicianId: string) {
    return tx.serviceTeamMembership.upsert({
      where: { serviceTeamId_technicianId: { serviceTeamId: teamId, technicianId } },
      update: { isActive: true },
      create: { serviceTeamId: teamId, technicianId, isActive: true },
    });
  },

  deactivateMemberships(tx: DbClient, teamId: string, keepTechnicianIds: string[]) {
    return tx.serviceTeamMembership.updateMany({
      where: { serviceTeamId: teamId, isActive: true, technicianId: { notIn: keepTechnicianIds } },
      data: { isActive: false },
    });
  },

  // Service notices
  listNotices(where: Prisma.ServiceNoticeWhereInput, skip: number, take: number) {
    return prisma.serviceNotice.findMany({
      where,
      select: {
        id: true,
        title: true,
        description: true,
        isPublished: true,
        publishedAt: true,
        expiresAt: true,
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { id: true, fullName: true } },
        publishedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
  },

  countNotices(where: Prisma.ServiceNoticeWhereInput) {
    return prisma.serviceNotice.count({ where });
  },

  findNoticeById(id: string) {
    return prisma.serviceNotice.findUnique({ where: { id } });
  },

  createNotice(tx: DbClient, data: Prisma.ServiceNoticeUncheckedCreateInput) {
    return tx.serviceNotice.create({ data });
  },

  updateNotice(tx: DbClient, id: string, data: Prisma.ServiceNoticeUncheckedUpdateInput) {
    return tx.serviceNotice.update({ where: { id }, data });
  },

  listActiveNotices(now: Date) {
    return prisma.serviceNotice.findMany({
      where: {
        isPublished: true,
        AND: [
          { OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
          { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        ],
      },
      select: {
        id: true,
        title: true,
        description: true,
        publishedAt: true,
        expiresAt: true,
      },
      orderBy: { publishedAt: "desc" },
    });
  },

  // Overview aggregates
  async getOverviewData() {
    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      suspendedUsers,
      totalRequests,
      pendingRequests,
      inProgressRequests,
      completedRequests,
      rejectedRequests,
      totalCategories,
      activeCategories,
      totalTeams,
      activeTeams,
      totalLocations,
      activeLocations,
      publishedNotices,
      totalAuditLogs,
      requestsByStatus,
      requestsByPriority,
      categoryRows,
      categoryTotals,
      categoryResolved,
      recentRequests,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "ACTIVE" } }),
      prisma.user.count({ where: { status: "INACTIVE" } }),
      prisma.user.count({ where: { status: "SUSPENDED" } }),
      prisma.serviceRequest.count(),
      prisma.serviceRequest.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "AWAITING_INFORMATION"] } } }),
      prisma.serviceRequest.count({ where: { status: { in: ["ASSIGNED", "IN_PROGRESS", "ESCALATED", "REOPENED"] } } }),
      prisma.serviceRequest.count({ where: { status: { in: ["RESOLVED", "CLOSED"] } } }),
      prisma.serviceRequest.count({ where: { status: "REJECTED" } }),
      prisma.serviceCategory.count(),
      prisma.serviceCategory.count({ where: { isActive: true } }),
      prisma.serviceTeam.count(),
      prisma.serviceTeam.count({ where: { isActive: true } }),
      prisma.campusLocation.count(),
      prisma.campusLocation.count({ where: { isActive: true } }),
      prisma.serviceNotice.count({ where: { isPublished: true } }),
      prisma.auditLog.count(),
      prisma.serviceRequest.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.serviceRequest.groupBy({ by: ["priority"], _count: { _all: true } }),
      prisma.serviceCategory.findMany({ select: { id: true, name: true } }),
      prisma.serviceRequest.groupBy({ by: ["categoryId"], _count: { _all: true } }),
      prisma.serviceRequest.groupBy({
        by: ["categoryId"],
        where: { status: { in: ["RESOLVED", "CLOSED"] } },
        _count: { _all: true },
      }),
      prisma.serviceRequest.findMany({
        where: { submittedAt: { gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 183) } },
        select: { submittedAt: true, resolvedAt: true },
      }),
    ]);

    return {
      summary: {
        totalUsers,
        activeUsers,
        inactiveUsers,
        suspendedUsers,
        totalRequests,
        pendingRequests,
        inProgressRequests,
        completedRequests,
        rejectedRequests,
        totalCategories,
        activeCategories,
        totalTeams,
        activeTeams,
        totalLocations,
        activeLocations,
        publishedNotices,
        totalAuditLogs,
      },
      requestsByStatus,
      requestsByPriority,
      categoryRows,
      categoryTotals,
      categoryResolved,
      recentRequests,
    };
  },
};
