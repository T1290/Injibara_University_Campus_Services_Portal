import type { RoleCode } from "./roles";

/**
 * Granular permission keys. Routes should authorize with these constants
 * (via authorizePermission) instead of comparing role names inline.
 */
export const PERMISSIONS = {
  AUTH_SELF: "auth:self",

  REQUEST_CREATE: "request:create",
  REQUEST_READ_OWN: "request:read:own",
  REQUEST_SEARCH_OWN: "request:search:own",
  REQUEST_READ_ALL: "request:read:all",
  REQUEST_READ_ASSIGNED: "request:read:assigned",
  REQUEST_READ_OVERSIGHT: "request:read:oversight",
  REQUEST_REVIEW: "request:review",
  REQUEST_PRIORITY: "request:priority",
  REQUEST_ASSIGN: "request:assign",
  REQUEST_CLARIFY: "request:clarify",
  REQUEST_WORK: "request:work",
  REQUEST_RESOLVE: "request:resolve",
  REQUEST_ESCALATE: "request:escalate",
  REQUEST_CLOSE: "request:close",
  REQUEST_REOPEN: "request:reopen",
  REQUEST_CANCEL: "request:cancel",
  RESOLUTION_REVIEW: "resolution:review",
  ASSIGNMENT_RESPOND: "assignment:respond",

  FEEDBACK_CREATE: "feedback:create",

  CATALOG_READ: "catalog:read",
  CATALOG_MANAGE: "catalog:manage",

  NOTIFICATION_READ_OWN: "notification:read:own",
  NOTICE_PUBLISH: "notice:publish",

  REPORT_READ: "report:read",
  REPORT_READ_OPERATIONAL: "report:read:operational",
  REPORT_READ_MANAGEMENT: "report:read:management",
  REPORT_EXPORT: "report:export",

  ADMIN_USERS: "admin:users",
  ADMIN_OVERVIEW: "admin:overview",
  ADMIN_ROLES: "admin:roles",
  ADMIN_CATEGORIES: "admin:categories",
  ADMIN_SERVICES: "admin:services",
  ADMIN_TEAMS: "admin:teams",
  ADMIN_LOCATIONS: "admin:locations",
  ADMIN_NOTICES: "admin:notices",
  ADMIN_REQUESTS: "admin:requests",
  ADMIN_AUDIT: "admin:audit",
  ADMIN_REPORTS: "admin:reports",
  ADMIN_PASSWORD_RESET: "admin:password-reset",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const requesterPermissions = [
  PERMISSIONS.AUTH_SELF,
  PERMISSIONS.REQUEST_CREATE,
  PERMISSIONS.REQUEST_READ_OWN,
  PERMISSIONS.REQUEST_SEARCH_OWN,
  PERMISSIONS.REQUEST_CANCEL,
  PERMISSIONS.FEEDBACK_CREATE,
  PERMISSIONS.CATALOG_READ,
  PERMISSIONS.NOTIFICATION_READ_OWN,
] as const;

/**
 * Role -> permission matrix. SYSTEM_ADMIN receives administrative permissions
 * only; it does not inherit coordinator or technician operational permissions.
 */
export const ROLE_PERMISSIONS: Record<RoleCode, readonly Permission[]> = {
  STUDENT: requesterPermissions,
  INSTRUCTOR: requesterPermissions,
  ADMIN_STAFF: requesterPermissions,
  COORDINATOR: [
    PERMISSIONS.AUTH_SELF,
    PERMISSIONS.REQUEST_READ_ALL,
    PERMISSIONS.REQUEST_REVIEW,
    PERMISSIONS.REQUEST_PRIORITY,
    PERMISSIONS.REQUEST_ASSIGN,
    PERMISSIONS.REQUEST_CLARIFY,
    PERMISSIONS.REQUEST_CANCEL,
    PERMISSIONS.REQUEST_CLOSE,
    PERMISSIONS.REQUEST_REOPEN,
    PERMISSIONS.RESOLUTION_REVIEW,
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.NOTIFICATION_READ_OWN,
    PERMISSIONS.NOTICE_PUBLISH,
    PERMISSIONS.REPORT_READ_OPERATIONAL,
  ],
  TECHNICIAN: [
    PERMISSIONS.AUTH_SELF,
    PERMISSIONS.REQUEST_READ_ASSIGNED,
    PERMISSIONS.ASSIGNMENT_RESPOND,
    PERMISSIONS.REQUEST_WORK,
    PERMISSIONS.REQUEST_RESOLVE,
    PERMISSIONS.REQUEST_ESCALATE,
    PERMISSIONS.REQUEST_CLARIFY,
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.NOTIFICATION_READ_OWN,
  ],
  SUPERVISOR: [
    PERMISSIONS.AUTH_SELF,
    PERMISSIONS.REQUEST_READ_OVERSIGHT,
    PERMISSIONS.REQUEST_ESCALATE,
    PERMISSIONS.REQUEST_CLOSE,
    PERMISSIONS.REQUEST_REOPEN,
    PERMISSIONS.REQUEST_CANCEL,
    PERMISSIONS.RESOLUTION_REVIEW,
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.NOTIFICATION_READ_OWN,
    PERMISSIONS.NOTICE_PUBLISH,
    PERMISSIONS.REPORT_READ_OPERATIONAL,
  ],
  SYSTEM_ADMIN: [
    PERMISSIONS.AUTH_SELF,
    PERMISSIONS.ADMIN_USERS,
    PERMISSIONS.ADMIN_OVERVIEW,
    PERMISSIONS.ADMIN_ROLES,
    PERMISSIONS.ADMIN_CATEGORIES,
    PERMISSIONS.ADMIN_SERVICES,
    PERMISSIONS.ADMIN_TEAMS,
    PERMISSIONS.ADMIN_LOCATIONS,
    PERMISSIONS.ADMIN_NOTICES,
    PERMISSIONS.ADMIN_REQUESTS,
    PERMISSIONS.ADMIN_AUDIT,
    PERMISSIONS.ADMIN_REPORTS,
    PERMISSIONS.ADMIN_PASSWORD_RESET,
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.CATALOG_MANAGE,
    PERMISSIONS.NOTICE_PUBLISH,
    PERMISSIONS.NOTIFICATION_READ_OWN,
    PERMISSIONS.REPORT_EXPORT,
  ],
  MANAGEMENT: [
    PERMISSIONS.AUTH_SELF,
    PERMISSIONS.CATALOG_READ,
    PERMISSIONS.NOTIFICATION_READ_OWN,
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.REPORT_READ_MANAGEMENT,
  ],
};

export function getPermissionsForRoles(roles: readonly RoleCode[]): ReadonlySet<Permission> {
  const granted = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      granted.add(permission);
    }
  }
  return granted;
}

export function hasPermission(roles: readonly RoleCode[], permission: Permission): boolean {
  return getPermissionsForRoles(roles).has(permission);
}

export function hasAllPermissions(
  roles: readonly RoleCode[],
  permissions: readonly Permission[],
): boolean {
  if (permissions.length === 0) return true;
  const granted = getPermissionsForRoles(roles);
  return permissions.every((permission) => granted.has(permission));
}

export function hasAnyPermission(
  roles: readonly RoleCode[],
  permissions: readonly Permission[],
): boolean {
  if (permissions.length === 0) return false;
  const granted = getPermissionsForRoles(roles);
  return permissions.some((permission) => granted.has(permission));
}
