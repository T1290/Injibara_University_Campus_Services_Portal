import { RequestStatus } from "@prisma/client";
import { hasPermission, type Permission, PERMISSIONS } from "../constants/permissions";
import type { RoleCode } from "../constants/roles";
import { ApiError } from "../utils/apiError";

/**
 * Approved request lifecycle transitions (SRS state machine).
 * Every transition must also produce a StatusHistory record in the service.
 */
export const STATUS_TRANSITIONS: Readonly<Record<RequestStatus, readonly RequestStatus[]>> = {
  [RequestStatus.SUBMITTED]: [
    RequestStatus.UNDER_REVIEW,
    RequestStatus.ASSIGNED,
    RequestStatus.REJECTED,
    RequestStatus.CANCELLED,
  ],
  [RequestStatus.UNDER_REVIEW]: [
    RequestStatus.ASSIGNED,
    RequestStatus.AWAITING_INFORMATION,
    RequestStatus.REJECTED,
    RequestStatus.CANCELLED,
  ],
  [RequestStatus.AWAITING_INFORMATION]: [
    RequestStatus.UNDER_REVIEW,
    RequestStatus.IN_PROGRESS,
    RequestStatus.REJECTED,
    RequestStatus.CANCELLED,
  ],
  [RequestStatus.ASSIGNED]: [
    RequestStatus.IN_PROGRESS,
    RequestStatus.ESCALATED,
    RequestStatus.UNDER_REVIEW,
  ],
  [RequestStatus.IN_PROGRESS]: [
    RequestStatus.ESCALATED,
    RequestStatus.RESOLVED,
    RequestStatus.AWAITING_INFORMATION,
  ],
  [RequestStatus.ESCALATED]: [RequestStatus.IN_PROGRESS, RequestStatus.RESOLVED],
  [RequestStatus.RESOLVED]: [
    RequestStatus.CLOSED,
    RequestStatus.REOPENED,
    RequestStatus.IN_PROGRESS,
  ],
  [RequestStatus.CLOSED]: [RequestStatus.REOPENED],
  [RequestStatus.REOPENED]: [RequestStatus.UNDER_REVIEW, RequestStatus.ASSIGNED],
  [RequestStatus.REJECTED]: [RequestStatus.REOPENED],
  [RequestStatus.CANCELLED]: [],
};

type TransitionKey = `${RequestStatus}->${RequestStatus}`;

const TRANSITION_PERMISSIONS: Readonly<Partial<Record<TransitionKey, Permission>>> = {
  "SUBMITTED->UNDER_REVIEW": PERMISSIONS.REQUEST_REVIEW,
  "SUBMITTED->ASSIGNED": PERMISSIONS.REQUEST_ASSIGN,
  "SUBMITTED->REJECTED": PERMISSIONS.REQUEST_REVIEW,
  "SUBMITTED->CANCELLED": PERMISSIONS.REQUEST_CANCEL,
  "UNDER_REVIEW->ASSIGNED": PERMISSIONS.REQUEST_ASSIGN,
  "UNDER_REVIEW->AWAITING_INFORMATION": PERMISSIONS.REQUEST_CLARIFY,
  "UNDER_REVIEW->REJECTED": PERMISSIONS.REQUEST_REVIEW,
  "UNDER_REVIEW->CANCELLED": PERMISSIONS.REQUEST_CANCEL,
  "AWAITING_INFORMATION->UNDER_REVIEW": PERMISSIONS.REQUEST_REVIEW,
  "AWAITING_INFORMATION->REJECTED": PERMISSIONS.REQUEST_REVIEW,
  "AWAITING_INFORMATION->CANCELLED": PERMISSIONS.REQUEST_CANCEL,
  "ASSIGNED->IN_PROGRESS": PERMISSIONS.REQUEST_WORK,
  "ASSIGNED->ESCALATED": PERMISSIONS.REQUEST_ESCALATE,
  "ASSIGNED->UNDER_REVIEW": PERMISSIONS.REQUEST_ASSIGN,
  "IN_PROGRESS->ESCALATED": PERMISSIONS.REQUEST_ESCALATE,
  "IN_PROGRESS->RESOLVED": PERMISSIONS.REQUEST_RESOLVE,
  "ESCALATED->IN_PROGRESS": PERMISSIONS.REQUEST_WORK,
  "ESCALATED->RESOLVED": PERMISSIONS.REQUEST_RESOLVE,
  "IN_PROGRESS->AWAITING_INFORMATION": PERMISSIONS.REQUEST_CLARIFY,
  "AWAITING_INFORMATION->IN_PROGRESS": PERMISSIONS.REQUEST_WORK,
  "RESOLVED->IN_PROGRESS": PERMISSIONS.RESOLUTION_REVIEW,
  "RESOLVED->CLOSED": PERMISSIONS.REQUEST_CLOSE,
  "RESOLVED->REOPENED": PERMISSIONS.REQUEST_REOPEN,
  "CLOSED->REOPENED": PERMISSIONS.REQUEST_REOPEN,
  "REOPENED->UNDER_REVIEW": PERMISSIONS.REQUEST_REVIEW,
  "REOPENED->ASSIGNED": PERMISSIONS.REQUEST_ASSIGN,
  "REJECTED->REOPENED": PERMISSIONS.REQUEST_REOPEN,
};

export function isValidStatusTransition(
  from: RequestStatus,
  to: RequestStatus,
): boolean {
  if (from === to) return false;
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function requiredPermissionForTransition(
  from: RequestStatus,
  to: RequestStatus,
): Permission | null {
  return TRANSITION_PERMISSIONS[`${from}->${to}` as TransitionKey] ?? null;
}

export function canTransitionStatus(
  roles: readonly RoleCode[],
  from: RequestStatus,
  to: RequestStatus,
): boolean {
  if (!isValidStatusTransition(from, to)) return false;
  const required = requiredPermissionForTransition(from, to);
  return required !== null && hasPermission(roles, required);
}

/**
 * Validates a transition for a role set. Resource-level rules (for example
 * technician-must-be-assigned) must be checked separately by the caller.
 */
export function assertStatusTransition(
  roles: readonly RoleCode[],
  from: RequestStatus,
  to: RequestStatus,
): Permission {
  if (!isValidStatusTransition(from, to)) {
    throw new ApiError(
      400,
      "INVALID_STATUS_TRANSITION",
      `Cannot move a request from ${from} to ${to}`,
    );
  }

  const required = requiredPermissionForTransition(from, to);
  if (!required || !hasPermission(roles, required)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to perform this transition");
  }

  return required;
}
