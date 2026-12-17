import { PERMISSIONS, hasPermission } from "../constants/permissions";
import type { RoleCode } from "../constants/roles";

export interface RequestAccessSubject {
  userId: string;
  roles: readonly RoleCode[];
}

export interface RequestAccessResource {
  requesterId: string;
  currentAssigneeId?: string | null;
  currentTeamId?: string | null;
  activeAssignmentAssigneeIds?: readonly string[];
}

export type RequestAccessLevel = "NONE" | "OWN" | "ASSIGNED" | "OVERSIGHT" | "ADMIN";

export function isRequesterOwner(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  return resource.requesterId === subject.userId;
}

export function isAssignedTechnician(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  if (resource.currentAssigneeId === subject.userId) return true;
  return (resource.activeAssignmentAssigneeIds ?? []).includes(subject.userId);
}

/**
 * Read scope for a single request.
 * - OVERSIGHT: coordinator/supervisor roles with all/oversight read permission.
 * - ADMIN: system administrator using administrative visibility.
 * - ASSIGNED: technician assigned to the request.
 * - OWN: requester who owns the request.
 * Management does not receive request-level access (BR-08).
 */
export function getRequestAccessLevel(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): RequestAccessLevel {
  if (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT) ||
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ALL)
  ) {
    return "OVERSIGHT";
  }

  if (hasPermission(subject.roles, PERMISSIONS.ADMIN_REQUESTS)) {
    return "ADMIN";
  }

  if (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ASSIGNED) &&
    isAssignedTechnician(subject, resource)
  ) {
    return "ASSIGNED";
  }

  if (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OWN) &&
    isRequesterOwner(subject, resource)
  ) {
    return "OWN";
  }

  return "NONE";
}

export function canViewRequest(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  return getRequestAccessLevel(subject, resource) !== "NONE";
}

export function canCreateRequest(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_CREATE);
}

export function canReviewRequest(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_REVIEW);
}

export function canSetRequestPriority(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_PRIORITY);
}

export function canAssignRequest(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_ASSIGN);
}

export function canReassignRequest(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  return canAssignRequest(subject) && getRequestAccessLevel(subject, resource) !== "NONE";
}

export function canRequestClarification(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_CLARIFY);
}

export function canRespondToAssignment(
  subject: RequestAccessSubject,
  assignment: { assignedToUserId?: string | null; status: string; acceptedAt?: Date | null },
): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.ASSIGNMENT_RESPOND) &&
    assignment.assignedToUserId === subject.userId &&
    assignment.status === "ACTIVE" &&
    !assignment.acceptedAt
  );
}

export function canRecordWork(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_WORK) && isAssignedTechnician(subject, resource)
  );
}

export function canResolveRequest(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_RESOLVE) &&
    isAssignedTechnician(subject, resource)
  );
}

export function canEscalateRequest(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_ESCALATE)) return false;
  return (
    isAssignedTechnician(subject, resource) ||
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT)
  );
}

export function canCloseRequest(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_CLOSE);
}

export function canReopenRequest(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REQUEST_REOPEN);
}

export function canSubmitFeedback(
  subject: RequestAccessSubject,
  resource: RequestAccessResource,
): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.FEEDBACK_CREATE) && isRequesterOwner(subject, resource)
  );
}

export function canManageCatalog(subject: RequestAccessSubject): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.CATALOG_MANAGE) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_CATEGORIES) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_SERVICES) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_TEAMS) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_LOCATIONS)
  );
}

export function canReadNotifications(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.NOTIFICATION_READ_OWN);
}

export function canReadReports(subject: RequestAccessSubject): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.REPORT_READ) ||
    hasPermission(subject.roles, PERMISSIONS.REPORT_READ_OPERATIONAL) ||
    hasPermission(subject.roles, PERMISSIONS.REPORT_READ_MANAGEMENT) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_REPORTS)
  );
}

export function canExportReports(subject: RequestAccessSubject): boolean {
  return hasPermission(subject.roles, PERMISSIONS.REPORT_EXPORT);
}
