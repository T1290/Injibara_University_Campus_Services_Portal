import { hasPermission, PERMISSIONS } from "../constants/permissions";
import type { RoleCode } from "../constants/roles";

export type TechnicianEligibilityCode =
  | "TECHNICIAN_NOT_FOUND"
  | "TECHNICIAN_INACTIVE"
  | "MISSING_TECHNICIAN_ROLE"
  | "NO_ACTIVE_TEAM_MEMBERSHIP"
  | "TEAM_MISMATCH";

export interface TechnicianEligibilityInput {
  technicianExists: boolean;
  technicianStatus: string;
  hasTechnicianRole: boolean;
  membershipActive: boolean;
  membershipTeamId?: string | null;
  requestedTeamId: string;
}

export type TechnicianEligibilityResult =
  | { eligible: true }
  | { eligible: false; code: TechnicianEligibilityCode; message: string };

/**
 * Pure eligibility check. The caller loads the technician account and team
 * membership from the database and passes the facts here.
 */
export function evaluateTechnicianEligibility(
  input: TechnicianEligibilityInput,
): TechnicianEligibilityResult {
  if (!input.technicianExists) {
    return { eligible: false, code: "TECHNICIAN_NOT_FOUND", message: "Technician account was not found" };
  }
  if (input.technicianStatus !== "ACTIVE") {
    return { eligible: false, code: "TECHNICIAN_INACTIVE", message: "Technician account is not active" };
  }
  if (!input.hasTechnicianRole) {
    return {
      eligible: false,
      code: "MISSING_TECHNICIAN_ROLE",
      message: "The selected user does not hold the technician role",
    };
  }
  if (!input.membershipActive) {
    return {
      eligible: false,
      code: "NO_ACTIVE_TEAM_MEMBERSHIP",
      message: "The technician is not an active member of a service team",
    };
  }
  if (input.membershipTeamId !== input.requestedTeamId) {
    return {
      eligible: false,
      code: "TEAM_MISMATCH",
      message: "The technician must belong to the selected service team",
    };
  }
  return { eligible: true };
}

export interface AssignmentState {
  status: string;
  assignedToUserId?: string | null;
  acceptedAt?: Date | null;
  completedAt?: Date | null;
  unassignedAt?: Date | null;
}

export function isAssignmentActive(assignment: AssignmentState): boolean {
  return (
    assignment.status === "ACTIVE" &&
    !assignment.acceptedAt &&
    !assignment.completedAt &&
    !assignment.unassignedAt
  );
}

export function canAcceptAssignment(
  subject: { userId: string; roles: readonly RoleCode[] },
  assignment: AssignmentState,
): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.ASSIGNMENT_RESPOND) &&
    assignment.assignedToUserId === subject.userId &&
    assignment.status === "ACTIVE" &&
    !assignment.acceptedAt &&
    !assignment.completedAt &&
    !assignment.unassignedAt
  );
}

export function canDeclineAssignment(
  subject: { userId: string; roles: readonly RoleCode[] },
  assignment: AssignmentState,
  requestStatus: string,
): boolean {
  return canAcceptAssignment(subject, assignment) && requestStatus === "ASSIGNED";
}

export function canReassignAssignment(assignment: AssignmentState): boolean {
  return assignment.status === "ACTIVE" && !assignment.completedAt && !assignment.unassignedAt;
}
