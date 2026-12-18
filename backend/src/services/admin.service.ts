import { AuditAction, Prisma } from "@prisma/client";
import { env } from "../config/env";
import { ROLE_CODES, type RoleCode } from "../constants/roles";
import {
  adminRepository,
  type AdminTeamRecord,
  type AdminUserRecord,
} from "../repositories/admin.repository";
import { recordAudit } from "./audit.service";
import { generateUserCode } from "./identity.service";
import { listRequests, getRequestById } from "./request.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { hashPassword } from "../utils/password";
import { generateTemporaryPassword } from "../utils/temporaryPassword";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type {
  AdminUserListQuery,
  AuditLogListQuery,
  CategoryCreateInput,
  CategoryUpdateInput,
  CreateAdminUserInput,
  LocationCreateInput,
  LocationUpdateInput,
  TeamCreateInput,
  TeamUpdateInput,
  UpdateAdminUserInput,
} from "../validators/admin.validator";
import type { ServiceCreateInput, ServiceUpdateInput } from "../validators/catalog.validator";
import type { ListRequestsQuery } from "../validators/request.validator";

export interface AdminSubject {
  userId: string;
  roles: readonly RoleCode[];
}

const SYSTEM_ADMIN = ROLE_CODES.SYSTEM_ADMIN;

function notFound(entity: string): ApiError {
  return new ApiError(404, "NOT_FOUND", `${entity} was not found`);
}

export function toAdminUser(user: AdminUserRecord) {
  return {
    id: user.id,
    userCode: user.userCode,
    universityId: user.universityId,
    email: user.email,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    department: user.department,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt,
    passwordChangedAt: user.passwordChangedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles: user.roles.map((entry) => ({ code: entry.role.code, name: entry.role.name })),
  };
}

export function toAdminTeam(team: AdminTeamRecord) {
  return {
    id: team.id,
    name: team.name,
    description: team.description,
    categoryId: team.categoryId,
    category: team.category,
    isActive: team.isActive,
    createdAt: team.createdAt,
    updatedAt: team.updatedAt,
    assignedMembers: team.memberships.map((membership) => membership.technician),
    activeAssignments: team._count.assignments,
  };
}

export async function listUsers(query: AdminUserListQuery) {
  const where: Prisma.UserWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.role) where.roles = { some: { isActive: true, role: { code: query.role } } };
  if (query.q) {
    where.OR = [
      { fullName: { contains: query.q, mode: "insensitive" } },
      { email: { contains: query.q, mode: "insensitive" } },
      { universityId: { contains: query.q, mode: "insensitive" } },
      { department: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const { page, pageSize, skip, take } = toPagination(query);
  const [users, total] = await Promise.all([
    adminRepository.listUsers(where, skip, take),
    adminRepository.countUsers(where),
  ]);

  return buildPaginatedData(users.map(toAdminUser), page, pageSize, total);
}

export async function listRoles() {
  const roles = await adminRepository.listRoles();
  return roles.map((role) => ({
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    userCount: role._count.users,
  }));
}

export async function getUserDetail(userId: string) {
  const user = await adminRepository.findUserById(userId);
  if (!user) throw notFound("User");

  const [activeResetCodes, recentAudits] = await Promise.all([
    adminRepository.listActiveResetCodes(userId),
    adminRepository.listRecentAuditsForUser(userId, 10),
  ]);

  return { user: toAdminUser(user), activeResetCodes, recentAudits };
}

export async function createUser(
  subject: AdminSubject,
  input: CreateAdminUserInput,
  meta: RequestMeta,
) {
  const roleCodes = [...new Set(input.roleCodes)];

  // Reserved example domains are for development only.
  if (env.nodeEnv === "production" && /@example\.(com|org|net)$/i.test(input.email)) {
    throw new ApiError(
      400,
      "INVALID_EMAIL_DOMAIN",
      "Example email addresses cannot be used for production accounts",
    );
  }

  // Initial credential: admin-supplied or cryptographically generated. It is
  // returned exactly once (to the creating administrator) and never stored raw.
  const temporaryPassword = input.password ?? generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  const temporaryPasswordExpiresAt = new Date(
    Date.now() + env.temporaryPasswordTtlHours * 3_600_000,
  );

  const userId = await adminRepository.runInTransaction(async (tx) => {
    const roles = await adminRepository.findRolesByCodes(tx, roleCodes);
    if (roles.length !== roleCodes.length) {
      throw new ApiError(400, "UNKNOWN_ROLE", "One or more roles are not recognised");
    }

    const userCode = await generateUserCode(tx, roleCodes as RoleCode[]);

    const created = await adminRepository.createUser(tx, {
      fullName: input.fullName,
      email: input.email,
      universityId: input.universityId || null,
      phoneNumber: input.phoneNumber || null,
      department: input.department || null,
      status: input.status,
      passwordHash,
      userCode,
      mustChangePassword: true,
      temporaryPasswordExpiresAt,
    });

    await adminRepository.replaceUserRoles(
      tx,
      created.id,
      roles.map((role) => role.id),
      subject.userId,
    );

    await recordAudit(tx, {
      actorUserId: subject.userId,
      targetUserId: created.id,
      action: AuditAction.USER_ACCOUNT_CREATED,
      entityType: "User",
      entityId: created.id,
      description: "User account created",
      newValues: { email: input.email, status: input.status, roleCodes, userCode },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      targetUserId: created.id,
      action: AuditAction.CAMPSERVE_ID_GENERATED,
      entityType: "User",
      entityId: created.id,
      description: "CampServe ID generated",
      newValues: { userCode },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      targetUserId: created.id,
      action: AuditAction.TEMPORARY_PASSWORD_GENERATED,
      entityType: "User",
      entityId: created.id,
      // The credential itself is never recorded.
      description: "Temporary initial credential generated",
      newValues: { expiresAt: temporaryPasswordExpiresAt.toISOString() },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (input.status === "ACTIVE") {
      await recordAudit(tx, {
        actorUserId: subject.userId,
        targetUserId: created.id,
        action: AuditAction.ACCOUNT_ACTIVATED,
        entityType: "User",
        entityId: created.id,
        description: "Account created in active status",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    return created.id;
  });

  const created = await adminRepository.findUserById(userId);
  if (!created) throw notFound("User");
  return { user: toAdminUser(created), temporaryPassword };
}

export async function updateUser(
  subject: AdminSubject,
  userId: string,
  input: UpdateAdminUserInput,
  meta: RequestMeta,
) {
  const existing = await adminRepository.findUserById(userId);
  if (!existing) throw notFound("User");

  const data: Prisma.UserUncheckedUpdateInput = {};
  if (input.fullName !== undefined && input.fullName !== existing.fullName) data.fullName = input.fullName;
  if (input.universityId !== undefined && (input.universityId || null) !== existing.universityId) {
    data.universityId = input.universityId || null;
  }
  if (input.phoneNumber !== undefined && (input.phoneNumber || null) !== existing.phoneNumber) {
    data.phoneNumber = input.phoneNumber || null;
  }
  if (input.department !== undefined && (input.department || null) !== existing.department) {
    data.department = input.department || null;
  }
  if (input.email !== undefined && input.email !== existing.email) {
    data.email = input.email;
    // Identity change invalidates existing sessions.
    data.tokenVersion = { increment: 1 };
  }

  if (Object.keys(data).length === 0) {
    throw new ApiError(400, "NOTHING_TO_UPDATE", "Provide at least one changed field");
  }

  const updated = await adminRepository.runInTransaction(async (tx) => {
    const user = await adminRepository.updateUser(tx, userId, data);
    await recordAudit(tx, {
      actorUserId: subject.userId,
      targetUserId: userId,
      action: AuditAction.USER_UPDATED,
      entityType: "User",
      entityId: userId,
      description: "User profile updated",
      oldValues: { email: existing.email, universityId: existing.universityId },
      newValues: {
        email: user.email,
        universityId: user.universityId,
        changedFields: Object.keys(data),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return user;
  });

  return toAdminUser(updated);
}

export async function updateUserStatus(
  subject: AdminSubject,
  userId: string,
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED",
  meta: RequestMeta,
) {
  if (subject.userId === userId) {
    throw new ApiError(403, "SELF_MODIFICATION_FORBIDDEN", "You cannot change your own account status");
  }

  const state = await adminRepository.findUserSecurityState(userId);
  if (!state) throw notFound("User");

  const isAdmin = state.roles.some((entry) => entry.role.code === SYSTEM_ADMIN);
  if (isAdmin && state.status === "ACTIVE" && status !== "ACTIVE") {
    const otherAdmins = await adminRepository.countActiveUsersWithRole(SYSTEM_ADMIN, userId);
    if (otherAdmins === 0) {
      throw new ApiError(
        409,
        "LAST_SYSTEM_ADMIN",
        "At least one active system administrator must remain",
      );
    }
  }

  const updated = await adminRepository.runInTransaction(async (tx) => {
    const user = await adminRepository.updateUserStatus(tx, userId, status);
    await recordAudit(tx, {
      actorUserId: subject.userId,
      targetUserId: userId,
      action:
        status === "ACTIVE" ? AuditAction.USER_ACTIVATED : AuditAction.USER_DEACTIVATED,
      entityType: "User",
      entityId: userId,
      description: `User account status changed to ${status}`,
      oldValues: { status: state.status },
      newValues: { status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return user;
  });

  return toAdminUser(updated);
}

export async function updateUserRoles(
  subject: AdminSubject,
  userId: string,
  roleCodes: string[],
  meta: RequestMeta,
) {
  if (subject.userId === userId) {
    throw new ApiError(403, "SELF_MODIFICATION_FORBIDDEN", "You cannot change your own roles");
  }

  const state = await adminRepository.findUserSecurityState(userId);
  if (!state) throw notFound("User");

  const nextCodes = [...new Set(roleCodes)];
  const previousCodes = state.roles.map((entry) => entry.role.code);
  const hadAdmin = previousCodes.includes(SYSTEM_ADMIN);

  if (hadAdmin && state.status === "ACTIVE" && !nextCodes.includes(SYSTEM_ADMIN)) {
    const otherAdmins = await adminRepository.countActiveUsersWithRole(SYSTEM_ADMIN, userId);
    if (otherAdmins === 0) {
      throw new ApiError(
        409,
        "LAST_SYSTEM_ADMIN",
        "At least one active system administrator must remain",
      );
    }
  }

  await adminRepository.runInTransaction(async (tx) => {
    const roles = await adminRepository.findRolesByCodes(tx, nextCodes);
    if (roles.length !== nextCodes.length) {
      throw new ApiError(400, "UNKNOWN_ROLE", "One or more roles are not recognised");
    }

    await adminRepository.replaceUserRoles(
      tx,
      userId,
      roles.map((role) => role.id),
      subject.userId,
    );
    await adminRepository.bumpTokenVersion(tx, userId);

    const added = nextCodes.filter((code) => !previousCodes.includes(code));
    const removed = previousCodes.filter((code) => !nextCodes.includes(code));

    if (added.length > 0) {
      await recordAudit(tx, {
        actorUserId: subject.userId,
        targetUserId: userId,
        action: AuditAction.USER_ROLE_ASSIGNED,
        entityType: "User",
        entityId: userId,
        description: "Roles assigned to user",
        newValues: { roleCodes: added },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    if (removed.length > 0) {
      await recordAudit(tx, {
        actorUserId: subject.userId,
        targetUserId: userId,
        action: AuditAction.USER_ROLE_REMOVED,
        entityType: "User",
        entityId: userId,
        description: "Roles removed from user",
        oldValues: { roleCodes: removed },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }
  });

  const updated = await adminRepository.findUserById(userId);
  if (!updated) throw notFound("User");
  return toAdminUser(updated);
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

interface MonthlyBucket {
  month: string;
  label: string;
  submitted: number;
  resolved: number;
  start: Date;
  end: Date;
}

export function buildMonthlyActivity(
  rows: ReadonlyArray<{ submittedAt: Date; resolvedAt: Date | null }>,
  now = new Date(),
): Array<{ month: string; label: string; submitted: number; resolved: number }> {
  const buckets: MonthlyBucket[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    buckets.push({
      month: `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`,
      label: start.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
      submitted: 0,
      resolved: 0,
      start,
      end,
    });
  }

  for (const row of rows) {
    for (const bucket of buckets) {
      if (row.submittedAt >= bucket.start && row.submittedAt < bucket.end) bucket.submitted += 1;
      if (row.resolvedAt && row.resolvedAt >= bucket.start && row.resolvedAt < bucket.end) {
        bucket.resolved += 1;
      }
    }
  }

  return buckets.map(({ month, label, submitted, resolved }) => ({
    month,
    label,
    submitted,
    resolved,
  }));
}

export async function getOverview() {
  const raw = await adminRepository.getOverviewData();

  const totalMap = new Map(raw.categoryTotals.map((entry) => [entry.categoryId, entry._count._all]));
  const resolvedMap = new Map(
    raw.categoryResolved.map((entry) => [entry.categoryId, entry._count._all]),
  );

  const categoryPerformance = raw.categoryRows
    .map((category) => ({
      id: category.id,
      name: category.name,
      total: totalMap.get(category.id) ?? 0,
      resolved: resolvedMap.get(category.id) ?? 0,
    }))
    .filter((category) => category.total > 0)
    .sort((left, right) => right.total - left.total);

  return {
    summary: raw.summary,
    charts: {
      requestsByStatus: raw.requestsByStatus.map((entry) => ({
        status: entry.status,
        count: entry._count._all,
      })),
      requestsByPriority: raw.requestsByPriority.map((entry) => ({
        priority: entry.priority,
        count: entry._count._all,
      })),
      categoryPerformance,
      monthlyActivity: buildMonthlyActivity(raw.recentRequests),
    },
  };
}

// ---------------------------------------------------------------------------
// Audit logs
// ---------------------------------------------------------------------------

/**
 * Date inputs from the audit log page are calendar days (`YYYY-MM-DD`).
 * A date-only end bound must include that whole UTC day; an instant keeps
 * its exact timestamp.
 */
function parseAuditDateBoundary(value: string, endOfDay: boolean): Date {
  const date = new Date(value);
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

export async function listAuditLogs(query: AuditLogListQuery) {
  const where: Prisma.AuditLogWhereInput = {};
  if (query.entityType) where.entityType = query.entityType;
  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from ? { gte: parseAuditDateBoundary(query.from, false) } : {}),
      ...(query.to ? { lte: parseAuditDateBoundary(query.to, true) } : {}),
    };
  }
  if (query.q) {
    where.OR = [
      { description: { contains: query.q, mode: "insensitive" } },
      { entityType: { contains: query.q, mode: "insensitive" } },
      { actorUser: { fullName: { contains: query.q, mode: "insensitive" } } },
      { actorUser: { email: { contains: query.q, mode: "insensitive" } } },
      { targetUser: { email: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  const { page, pageSize, skip, take } = toPagination(query);
  const [items, total] = await Promise.all([
    adminRepository.listAuditLogs(where, skip, take),
    adminRepository.countAuditLogs(where),
  ]);

  return buildPaginatedData(items, page, pageSize, total);
}

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------

export async function listCategories() {
  const categories = await adminRepository.listCategories();
  return { categories };
}

export async function createCategory(
  subject: AdminSubject,
  input: CategoryCreateInput,
  meta: RequestMeta,
) {
  return adminRepository.runInTransaction(async (tx) => {
    const category = await adminRepository.createCategory(tx, {
      code: input.code,
      name: input.name,
      description: input.description || null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_CATEGORY_CREATED,
      entityType: "ServiceCategory",
      entityId: category.id,
      description: "Service category created",
      newValues: { code: category.code, name: category.name, isActive: category.isActive },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { category };
  });
}

export async function updateCategory(
  subject: AdminSubject,
  categoryId: string,
  input: CategoryUpdateInput,
  meta: RequestMeta,
) {
  const existing = await adminRepository.findCategoryById(categoryId);
  if (!existing) throw notFound("Service category");

  return adminRepository.runInTransaction(async (tx) => {
    const category = await adminRepository.updateCategory(tx, categoryId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_CATEGORY_UPDATED,
      entityType: "ServiceCategory",
      entityId: category.id,
      description: "Service category updated",
      oldValues: { name: existing.name, isActive: existing.isActive, sortOrder: existing.sortOrder },
      newValues: { name: category.name, isActive: category.isActive, sortOrder: category.sortOrder },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { category };
  });
}

export async function listServices() {
  const services = await adminRepository.listServices();
  return { services };
}

export async function createService(
  subject: AdminSubject,
  input: ServiceCreateInput,
  meta: RequestMeta,
) {
  const category = await adminRepository.findCategoryById(input.categoryId);
  if (!category) throw notFound("Service category");

  return adminRepository.runInTransaction(async (tx) => {
    const service = await adminRepository.createService(tx, {
      categoryId: input.categoryId,
      name: input.name,
      description: input.description || null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_CREATED,
      entityType: "Service",
      entityId: service.id,
      description: "Service created",
      newValues: {
        name: service.name,
        categoryId: service.categoryId,
        isActive: service.isActive,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { service };
  });
}

export async function updateService(
  subject: AdminSubject,
  serviceId: string,
  input: ServiceUpdateInput,
  meta: RequestMeta,
) {
  const existing = await adminRepository.findServiceById(serviceId);
  if (!existing) throw notFound("Service");

  if (input.categoryId !== undefined) {
    const category = await adminRepository.findCategoryById(input.categoryId);
    if (!category) throw notFound("Service category");
  }

  return adminRepository.runInTransaction(async (tx) => {
    const service = await adminRepository.updateService(tx, serviceId, {
      ...(input.categoryId !== undefined ? { category: { connect: { id: input.categoryId } } } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    const action =
      input.isActive !== undefined && input.isActive !== existing.isActive
        ? input.isActive
          ? AuditAction.SERVICE_ACTIVATED
          : AuditAction.SERVICE_DEACTIVATED
        : AuditAction.SERVICE_UPDATED;

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action,
      entityType: "Service",
      entityId: service.id,
      description: "Service updated",
      oldValues: {
        name: existing.name,
        categoryId: existing.categoryId,
        isActive: existing.isActive,
        sortOrder: existing.sortOrder,
      },
      newValues: {
        name: service.name,
        categoryId: service.categoryId,
        isActive: service.isActive,
        sortOrder: service.sortOrder,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { service };
  });
}

export async function listLocations() {
  const locations = await adminRepository.listLocations();
  return { locations };
}

export async function createLocation(
  subject: AdminSubject,
  input: LocationCreateInput,
  meta: RequestMeta,
) {
  return adminRepository.runInTransaction(async (tx) => {
    const location = await adminRepository.createLocation(tx, {
      name: input.name,
      building: input.building || null,
      block: input.block || null,
      description: input.description || null,
      isActive: input.isActive ?? true,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_LOCATION_CREATED,
      entityType: "CampusLocation",
      entityId: location.id,
      description: "Campus location created",
      newValues: { name: location.name, isActive: location.isActive },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { location };
  });
}

export async function updateLocation(
  subject: AdminSubject,
  locationId: string,
  input: LocationUpdateInput,
  meta: RequestMeta,
) {
  const existing = await adminRepository.findLocationById(locationId);
  if (!existing) throw notFound("Campus location");

  return adminRepository.runInTransaction(async (tx) => {
    const location = await adminRepository.updateLocation(tx, locationId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.building !== undefined ? { building: input.building || null } : {}),
      ...(input.block !== undefined ? { block: input.block || null } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_LOCATION_UPDATED,
      entityType: "CampusLocation",
      entityId: location.id,
      description: "Campus location updated",
      oldValues: { name: existing.name, isActive: existing.isActive },
      newValues: { name: location.name, isActive: location.isActive },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { location };
  });
}

export async function listTeams() {
  const teams = await adminRepository.listTeams();
  return { teams: teams.map(toAdminTeam) };
}

function assertCategoryExists(categoryId: string | null | undefined, category: { id: string } | null) {
  if (categoryId && !category) throw new ApiError(400, "INVALID_CATEGORY", "Service category was not found");
}

export async function createTeam(
  subject: AdminSubject,
  input: TeamCreateInput,
  meta: RequestMeta,
) {
  const category = input.categoryId
    ? await adminRepository.findCategoryById(input.categoryId)
    : null;
  assertCategoryExists(input.categoryId, category);

  const teamId = await adminRepository.runInTransaction(async (tx) => {
    const team = await adminRepository.createTeam(tx, {
      name: input.name,
      description: input.description || null,
      categoryId: input.categoryId || null,
      isActive: input.isActive ?? true,
    });
    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_TEAM_CREATED,
      entityType: "ServiceTeam",
      entityId: team.id,
      description: "Service team created",
      newValues: { name: input.name, categoryId: input.categoryId ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return team.id;
  });

  const team = await adminRepository.findTeamById(teamId);
  if (!team) throw notFound("Service team");
  return { team: toAdminTeam(team) };
}

export async function updateTeam(
  subject: AdminSubject,
  teamId: string,
  input: TeamUpdateInput,
  meta: RequestMeta,
) {
  const existing = await adminRepository.findTeamById(teamId);
  if (!existing) throw notFound("Service team");

  if (input.categoryId) {
    const category = await adminRepository.findCategoryById(input.categoryId);
    assertCategoryExists(input.categoryId, category);
  }

  await adminRepository.runInTransaction(async (tx) => {
    await adminRepository.updateTeam(tx, teamId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });
    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_TEAM_UPDATED,
      entityType: "ServiceTeam",
      entityId: teamId,
      description: "Service team updated",
      oldValues: { name: existing.name, categoryId: existing.categoryId, isActive: existing.isActive },
      newValues: {
        name: input.name ?? existing.name,
        categoryId: input.categoryId !== undefined ? input.categoryId : existing.categoryId,
        isActive: input.isActive ?? existing.isActive,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  const team = await adminRepository.findTeamById(teamId);
  if (!team) throw notFound("Service team");
  return { team: toAdminTeam(team) };
}

export async function updateTeamMembers(
  subject: AdminSubject,
  teamId: string,
  technicianIds: string[],
  meta: RequestMeta,
) {
  const team = await adminRepository.findTeamById(teamId);
  if (!team) throw notFound("Service team");

  const uniqueIds = [...new Set(technicianIds)];
  const technicians = await adminRepository.findTechniciansByIds(uniqueIds);
  if (technicians.length !== uniqueIds.length) {
    throw new ApiError(
      400,
      "INVALID_TECHNICIAN",
      "Every member must be an active user holding the technician role",
    );
  }

  await adminRepository.runInTransaction(async (tx) => {
    for (const technicianId of uniqueIds) {
      await adminRepository.upsertMembership(tx, teamId, technicianId);
    }
    await adminRepository.deactivateMemberships(tx, teamId, uniqueIds);

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_TEAM_UPDATED,
      entityType: "ServiceTeamMembership",
      entityId: teamId,
      description: "Service team memberships updated",
      oldValues: { technicianIds: team.memberships.map((membership) => membership.technician.id) },
      newValues: { technicianIds: uniqueIds },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  const updated = await adminRepository.findTeamById(teamId);
  if (!updated) throw notFound("Service team");
  return { team: toAdminTeam(updated) };
}

export async function getTeamMembers(teamId: string) {
  const team = await adminRepository.findTeamById(teamId);
  if (!team) throw notFound("Service team");
  return { members: toAdminTeam(team).assignedMembers };
}

// ---------------------------------------------------------------------------
// Read-only administrative request monitoring
// ---------------------------------------------------------------------------

export async function listAdminRequests(subject: AdminSubject, query: ListRequestsQuery) {
  return listRequests(subject, query);
}

export async function getAdminRequest(subject: AdminSubject, requestId: string) {
  const request = await getRequestById(subject, requestId);
  return { request };
}

// ---------------------------------------------------------------------------
// Service notices
// ---------------------------------------------------------------------------

export async function listNotices(query: {
  page: number;
  pageSize: number;
  q?: string;
  isPublished?: boolean;
}) {
  const where: Prisma.ServiceNoticeWhereInput = {};
  if (query.isPublished !== undefined) where.isPublished = query.isPublished;
  if (query.q) {
    where.OR = [
      { title: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
    ];
  }

  const { page, pageSize, skip, take } = toPagination(query);
  const [items, total] = await Promise.all([
    adminRepository.listNotices(where, skip, take),
    adminRepository.countNotices(where),
  ]);
  return buildPaginatedData(items, page, pageSize, total);
}

export async function getNotice(noticeId: string) {
  const notice = await adminRepository.findNoticeById(noticeId);
  if (!notice) throw notFound("Service notice");
  return { notice };
}

export async function createNotice(
  subject: AdminSubject,
  input: { title: string; description: string; expiresAt?: string | null },
  meta: RequestMeta,
) {
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    throw new ApiError(400, "INVALID_EXPIRY", "The expiry date must be in the future");
  }

  return adminRepository.runInTransaction(async (tx) => {
    const notice = await adminRepository.createNotice(tx, {
      title: input.title,
      description: input.description,
      expiresAt,
      createdByUserId: subject.userId,
    });
    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_NOTICE_CREATED,
      entityType: "ServiceNotice",
      entityId: notice.id,
      description: "Service notice created",
      newValues: { title: notice.title, expiresAt: notice.expiresAt },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { notice };
  });
}

export async function updateNotice(
  subject: AdminSubject,
  noticeId: string,
  input: { title?: string; description?: string; expiresAt?: string | null },
  meta: RequestMeta,
) {
  const existing = await adminRepository.findNoticeById(noticeId);
  if (!existing) throw notFound("Service notice");

  return adminRepository.runInTransaction(async (tx) => {
    const notice = await adminRepository.updateNotice(tx, noticeId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.expiresAt !== undefined
        ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
        : {}),
    });
    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.SERVICE_NOTICE_UPDATED,
      entityType: "ServiceNotice",
      entityId: noticeId,
      description: "Service notice updated",
      oldValues: { title: existing.title, expiresAt: existing.expiresAt },
      newValues: { title: notice.title, expiresAt: notice.expiresAt },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { notice };
  });
}

export async function publishNotice(
  subject: AdminSubject,
  noticeId: string,
  isPublished: boolean,
  meta: RequestMeta,
) {
  const existing = await adminRepository.findNoticeById(noticeId);
  if (!existing) throw notFound("Service notice");
  if (isPublished && existing.expiresAt && existing.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(400, "NOTICE_EXPIRED", "A notice with a past expiry date cannot be published");
  }

  return adminRepository.runInTransaction(async (tx) => {
    const notice = await adminRepository.updateNotice(tx, noticeId, {
      isPublished,
      publishedAt: isPublished ? existing.publishedAt ?? new Date() : existing.publishedAt,
      publishedByUserId: isPublished ? subject.userId : existing.publishedByUserId,
    });
    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: isPublished
        ? AuditAction.SERVICE_NOTICE_PUBLISHED
        : AuditAction.SERVICE_NOTICE_UNPUBLISHED,
      entityType: "ServiceNotice",
      entityId: noticeId,
      description: isPublished ? "Service notice published" : "Service notice unpublished",
      oldValues: { isPublished: existing.isPublished },
      newValues: { isPublished },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { notice };
  });
}

export async function listActiveNotices() {
  return { notices: await adminRepository.listActiveNotices(new Date()) };
}
