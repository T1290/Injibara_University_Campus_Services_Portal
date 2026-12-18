import { AssignmentStatus, AuditAction, RequestStatus, type Prisma } from "@prisma/client";
import { hasPermission, PERMISSIONS } from "../constants/permissions";
import { ROLE_CODES, type RoleCode } from "../constants/roles";
import { evaluateTechnicianEligibility } from "../domain/assignmentRules";
import { assertStatusTransition, isValidStatusTransition } from "../domain/requestStatus";
import { canViewRequest } from "../policies/requestAccess";
import {
  assignmentRepository,
  type AssignmentHistoryEntry,
} from "../repositories/assignment.repository";
import { catalogRepository } from "../repositories/catalog.repository";
import { requestRepository } from "../repositories/request.repository";
import { recordAudit } from "./audit.service";
import {
  buildAssignmentResponseNotification,
  buildRequestAssignedNotification,
  buildRequestReassignedNotification,
  createNotification,
} from "./notification.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type {
  AssignmentListQuery,
  AssignRequestInput,
  DeclineAssignmentInput,
  ReassignRequestInput,
} from "../validators/assignment.validator";

export interface AssignmentSubject {
  userId: string;
  roles: readonly RoleCode[];
}

const ASSIGNABLE_STATUSES: RequestStatus[] = [
  RequestStatus.SUBMITTED,
  RequestStatus.UNDER_REVIEW,
  RequestStatus.REOPENED,
];

function assignmentNotFound(): ApiError {
  return new ApiError(404, "ASSIGNMENT_NOT_FOUND", "Assignment was not found");
}

function actionForbidden(): ApiError {
  return new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action");
}

function hasOversightAccess(subject: AssignmentSubject): boolean {
  return (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ALL) ||
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_REQUESTS)
  );
}

export function canViewAssignment(
  subject: AssignmentSubject,
  resource: { technicianId?: string | null; requesterId: string },
): boolean {
  if (hasOversightAccess(subject)) return true;
  if (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ASSIGNED) &&
    resource.technicianId === subject.userId
  ) {
    return true;
  }
  if (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OWN) &&
    resource.requesterId === subject.userId
  ) {
    return true;
  }
  return false;
}

function buildAssignmentScope(subject: AssignmentSubject): Prisma.AssignmentWhereInput | null {
  if (hasOversightAccess(subject)) return {};

  const scopes: Prisma.AssignmentWhereInput[] = [];
  if (hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ASSIGNED)) {
    scopes.push({ assignedToUserId: subject.userId });
  }
  if (hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OWN)) {
    scopes.push({ request: { requesterId: subject.userId } });
  }

  if (scopes.length === 0) return null;
  return scopes.length === 1 ? scopes[0] : { OR: scopes };
}

function deriveAction(entry: AssignmentHistoryEntry, index: number): string {
  if (entry.status === AssignmentStatus.REASSIGNED) return "REASSIGNED";
  if (entry.status === AssignmentStatus.CANCELLED) return "DECLINED";
  if (entry.status === AssignmentStatus.COMPLETED || entry.completedAt) return "COMPLETED";
  if (entry.acceptedAt) return "ACCEPTED";
  return index === 0 ? "ASSIGNED" : "REASSIGNED";
}

function decorateHistory(subject: AssignmentSubject, history: AssignmentHistoryEntry[]) {
  const restrictToOwn =
    !hasOversightAccess(subject) &&
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ASSIGNED);

  return history
    .filter((entry) => !restrictToOwn || entry.assignedToUser?.id === subject.userId)
    .map((entry, index) => ({ ...entry, action: deriveAction(entry, index) }));
}

async function assertTechnicianEligible(teamId: string, technicianId: string) {
  const team = await catalogRepository.findActiveTeamById(teamId);
  if (!team) {
    throw new ApiError(404, "SERVICE_TEAM_NOT_FOUND", "Service team was not found or is inactive");
  }

  const technician = await assignmentRepository.findTechnicianEligibility(technicianId, teamId);
  const result = evaluateTechnicianEligibility({
    technicianExists: Boolean(technician),
    technicianStatus: technician?.status ?? "INACTIVE",
    hasTechnicianRole:
      technician?.roles.some((entry) => entry.role.code === ROLE_CODES.TECHNICIAN) ?? false,
    membershipActive:
      technician?.teamMemberships.some((entry) => entry.isActive) ?? false,
    membershipTeamId:
      technician?.teamMemberships.find((entry) => entry.isActive)?.serviceTeamId ?? null,
    requestedTeamId: teamId,
  });

  if (!result.eligible) {
    throw new ApiError(400, result.code, result.message);
  }

  return { team, technician: technician! };
}

function assertTeamServesCategory(team: { categoryId?: string | null }, categoryId: string) {
  if (team.categoryId && team.categoryId !== categoryId) {
    throw new ApiError(
      400,
      "TEAM_CATEGORY_MISMATCH",
      "The selected service team does not handle this request category",
    );
  }
}

export async function assignRequest(
  subject: AssignmentSubject,
  requestId: string,
  input: AssignRequestInput,
  meta: RequestMeta,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_ASSIGN)) throw actionForbidden();

  const { team, technician } = await assertTechnicianEligible(
    input.serviceTeamId,
    input.assignedToUserId,
  );

  return assignmentRepository.runInTransaction(async (tx) => {
    // Serialises concurrent assignment attempts for this request.
    await requestRepository.lockById(tx, requestId);

    const request = await assignmentRepository.findRequestForAssignment(tx, requestId);
    if (!request) throw new ApiError(404, "REQUEST_NOT_FOUND", "Service request was not found");

    if (!ASSIGNABLE_STATUSES.includes(request.status)) {
      throw new ApiError(
        409,
        "REQUEST_NOT_ASSIGNABLE",
        "This request cannot be assigned at its current status",
      );
    }

    const active = await assignmentRepository.findActiveByRequest(tx, requestId);
    if (active) {
      throw new ApiError(409, "ASSIGNMENT_EXISTS", "This request already has an active assignment");
    }

    assertTeamServesCategory(team, request.categoryId);
    assertStatusTransition(subject.roles, request.status, RequestStatus.ASSIGNED);

    const assignment = await assignmentRepository.create(tx, {
      requestId,
      assignedToUserId: input.assignedToUserId,
      serviceTeamId: input.serviceTeamId,
      assignedByUserId: subject.userId,
      status: AssignmentStatus.ACTIVE,
      assignmentNote: input.assignmentNote ?? null,
    });

    await requestRepository.update(tx, requestId, {
      status: RequestStatus.ASSIGNED,
      currentAssigneeId: input.assignedToUserId,
      currentTeam: { connect: { id: input.serviceTeamId } },
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId,
      fromStatus: request.status,
      toStatus: RequestStatus.ASSIGNED,
      changedByUserId: subject.userId,
      reason: `Assigned to ${technician.fullName} (${team.name})`,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_ASSIGNED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Service request assigned",
      oldValues: { status: request.status, technicianId: null, teamId: null },
      newValues: {
        status: RequestStatus.ASSIGNED,
        technicianId: input.assignedToUserId,
        teamId: input.serviceTeamId,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (input.assignedToUserId !== subject.userId) {
      await createNotification(
        tx,
        buildRequestAssignedNotification({
          recipientUserId: input.assignedToUserId,
          requestId,
          referenceNumber: request.referenceNumber,
          teamName: team.name,
        }),
      );
    }

    return assignment;
  });
}

export async function reassignRequest(
  subject: AssignmentSubject,
  requestId: string,
  input: ReassignRequestInput,
  meta: RequestMeta,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_ASSIGN)) throw actionForbidden();

  const { team } = await assertTechnicianEligible(input.serviceTeamId, input.assignedToUserId);

  return assignmentRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, requestId);

    const request = await assignmentRepository.findRequestForAssignment(tx, requestId);
    if (!request) throw new ApiError(404, "REQUEST_NOT_FOUND", "Service request was not found");

    if (request.status !== RequestStatus.ASSIGNED) {
      throw new ApiError(
        409,
        "REQUEST_NOT_REASSIGNABLE",
        "Only a request in ASSIGNED status can be reassigned in this increment",
      );
    }

    const active = await assignmentRepository.findActiveByRequest(tx, requestId);
    if (!active) {
      throw new ApiError(409, "NO_ACTIVE_ASSIGNMENT", "This request has no active assignment");
    }

    if (
      active.assignedToUserId === input.assignedToUserId &&
      active.serviceTeamId === input.serviceTeamId
    ) {
      throw new ApiError(409, "ASSIGNMENT_UNCHANGED", "The request is already assigned to this technician and team");
    }

    assertTeamServesCategory(team, request.categoryId);

    const marked = await assignmentRepository.updateMany(
      tx,
      { id: active.id, status: AssignmentStatus.ACTIVE },
      {
        status: AssignmentStatus.REASSIGNED,
        unassignedAt: new Date(),
        reason: input.reason,
      },
    );
    if (marked.count !== 1) {
      throw new ApiError(409, "ASSIGNMENT_CONFLICT", "The assignment changed concurrently; reload and retry");
    }

    const assignment = await assignmentRepository.create(tx, {
      requestId,
      assignedToUserId: input.assignedToUserId,
      serviceTeamId: input.serviceTeamId,
      assignedByUserId: subject.userId,
      status: AssignmentStatus.ACTIVE,
      assignmentNote: input.assignmentNote ?? null,
      reason: input.reason,
    });

    await requestRepository.update(tx, requestId, {
      currentAssigneeId: input.assignedToUserId,
      currentTeam: { connect: { id: input.serviceTeamId } },
      lastActivityAt: new Date(),
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_REASSIGNED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Service request reassigned",
      oldValues: {
        technicianId: active.assignedToUserId,
        teamId: active.serviceTeamId,
      },
      newValues: {
        technicianId: input.assignedToUserId,
        teamId: input.serviceTeamId,
        reason: input.reason,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (input.assignedToUserId !== subject.userId) {
      await createNotification(
        tx,
        buildRequestReassignedNotification({
          recipientUserId: input.assignedToUserId,
          requestId,
          referenceNumber: request.referenceNumber,
          reason: input.reason,
        }),
      );
    }

    return assignment;
  });
}

export async function reassignByAssignmentId(
  subject: AssignmentSubject,
  assignmentId: string,
  input: ReassignRequestInput,
  meta: RequestMeta,
) {
  const access = await assignmentRepository.findForAccess(assignmentId);
  if (!access) throw assignmentNotFound();
  return reassignRequest(subject, access.requestId, input, meta);
}

export async function acceptAssignment(
  subject: AssignmentSubject,
  assignmentId: string,
  meta: RequestMeta,
) {
  const preview = await assignmentRepository.findForAccess(assignmentId);
  if (!preview) throw assignmentNotFound();

  return assignmentRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, preview.requestId);

    const assignment = await assignmentRepository.findForMutation(tx, assignmentId);
    if (!assignment) throw assignmentNotFound();

    if (assignment.assignedToUserId !== subject.userId) throw actionForbidden();
    if (!hasPermission(subject.roles, PERMISSIONS.ASSIGNMENT_RESPOND)) throw actionForbidden();
    if (assignment.status !== AssignmentStatus.ACTIVE) {
      throw new ApiError(409, "ASSIGNMENT_NOT_ACTIVE", "This assignment is no longer active");
    }
    if (assignment.acceptedAt) {
      throw new ApiError(409, "ASSIGNMENT_ALREADY_ACCEPTED", "This assignment was already accepted");
    }
    if (assignment.request.status !== RequestStatus.ASSIGNED) {
      throw new ApiError(
        409,
        "ASSIGNMENT_RESPONSE_NOT_ALLOWED",
        "The request is not awaiting a technician response",
      );
    }

    assertStatusTransition(subject.roles, RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS);

    const updated = await assignmentRepository.updateMany(
      tx,
      {
        id: assignmentId,
        assignedToUserId: subject.userId,
        status: AssignmentStatus.ACTIVE,
        acceptedAt: null,
      },
      { acceptedAt: new Date() },
    );
    if (updated.count !== 1) {
      throw new ApiError(409, "ASSIGNMENT_CONFLICT", "The assignment changed concurrently; reload and retry");
    }

    await requestRepository.update(tx, preview.requestId, {
      status: RequestStatus.IN_PROGRESS,
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId: preview.requestId,
      fromStatus: RequestStatus.ASSIGNED,
      toStatus: RequestStatus.IN_PROGRESS,
      changedByUserId: subject.userId,
      reason: "Assignment accepted by technician",
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_STATUS_CHANGED,
      entityType: "ServiceRequest",
      entityId: preview.requestId,
      description: "Technician accepted the assignment",
      oldValues: { status: RequestStatus.ASSIGNED },
      newValues: { status: RequestStatus.IN_PROGRESS, assignmentAccepted: true },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (assignment.assignedByUserId !== subject.userId) {
      await createNotification(
        tx,
        buildAssignmentResponseNotification({
          recipientUserId: assignment.assignedByUserId,
          requestId: preview.requestId,
          referenceNumber: assignment.request.referenceNumber,
          accepted: true,
        }),
      );
    }

    return assignmentRepository.findById(assignmentId);
  });
}

export async function declineAssignment(
  subject: AssignmentSubject,
  assignmentId: string,
  input: DeclineAssignmentInput,
  meta: RequestMeta,
) {
  const preview = await assignmentRepository.findForAccess(assignmentId);
  if (!preview) throw assignmentNotFound();

  return assignmentRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, preview.requestId);

    const assignment = await assignmentRepository.findForMutation(tx, assignmentId);
    if (!assignment) throw assignmentNotFound();

    if (assignment.assignedToUserId !== subject.userId) throw actionForbidden();
    if (!hasPermission(subject.roles, PERMISSIONS.ASSIGNMENT_RESPOND)) throw actionForbidden();
    if (assignment.status !== AssignmentStatus.ACTIVE) {
      throw new ApiError(409, "ASSIGNMENT_NOT_ACTIVE", "This assignment is no longer active");
    }
    if (assignment.acceptedAt) {
      throw new ApiError(409, "ASSIGNMENT_ALREADY_ACCEPTED", "An accepted assignment cannot be declined");
    }
    if (assignment.request.status !== RequestStatus.ASSIGNED) {
      throw new ApiError(
        409,
        "ASSIGNMENT_RESPONSE_NOT_ALLOWED",
        "The request is not awaiting a technician response",
      );
    }

    // ASSIGNED -> UNDER_REVIEW is a valid lifecycle transition, but the
    // technician's decline is authorized by assignment ownership rather than
    // by the coordinator's request:assign permission.
    if (!isValidStatusTransition(RequestStatus.ASSIGNED, RequestStatus.UNDER_REVIEW)) {
      throw new ApiError(409, "INVALID_STATUS_TRANSITION", "The lifecycle does not allow this decline");
    }

    const updated = await assignmentRepository.updateMany(
      tx,
      {
        id: assignmentId,
        assignedToUserId: subject.userId,
        status: AssignmentStatus.ACTIVE,
        acceptedAt: null,
      },
      {
        status: AssignmentStatus.CANCELLED,
        unassignedAt: new Date(),
        reason: input.reason,
      },
    );
    if (updated.count !== 1) {
      throw new ApiError(409, "ASSIGNMENT_CONFLICT", "The assignment changed concurrently; reload and retry");
    }

    await requestRepository.update(tx, preview.requestId, {
      status: RequestStatus.UNDER_REVIEW,
      currentAssigneeId: null,
      currentTeam: { disconnect: true },
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId: preview.requestId,
      fromStatus: RequestStatus.ASSIGNED,
      toStatus: RequestStatus.UNDER_REVIEW,
      changedByUserId: subject.userId,
      reason: `Technician declined assignment: ${input.reason}`,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_STATUS_CHANGED,
      entityType: "ServiceRequest",
      entityId: preview.requestId,
      description: "Technician declined the assignment",
      oldValues: { status: RequestStatus.ASSIGNED },
      newValues: { status: RequestStatus.UNDER_REVIEW, assignmentDeclined: true, reason: input.reason },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (assignment.assignedByUserId !== subject.userId) {
      await createNotification(
        tx,
        buildAssignmentResponseNotification({
          recipientUserId: assignment.assignedByUserId,
          requestId: preview.requestId,
          referenceNumber: assignment.request.referenceNumber,
          accepted: false,
        }),
      );
    }

    return assignmentRepository.findById(assignmentId);
  });
}

export async function listAssignments(subject: AssignmentSubject, query: AssignmentListQuery) {
  const scope = buildAssignmentScope(subject);
  if (!scope) throw actionForbidden();

  const filters: Prisma.AssignmentWhereInput[] = [];
  if (query.status) filters.push({ status: query.status });
  if (query.teamId) filters.push({ serviceTeamId: query.teamId });
  if (query.requestId) filters.push({ requestId: query.requestId });
  if (query.technicianId) {
    if (!hasOversightAccess(subject) && query.technicianId !== subject.userId) {
      throw actionForbidden();
    }
    filters.push({ assignedToUserId: query.technicianId });
  }
  if (query.q) {
    filters.push({
      OR: [
        { request: { referenceNumber: { contains: query.q, mode: "insensitive" } } },
        { assignedToUser: { fullName: { contains: query.q, mode: "insensitive" } } },
        { serviceTeam: { name: { contains: query.q, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.AssignmentWhereInput = { AND: [scope, ...filters] };
  const { page, pageSize, skip, take } = toPagination(query);

  const [items, total] = await Promise.all([
    assignmentRepository.list(where, skip, take),
    assignmentRepository.count(where),
  ]);

  return buildPaginatedData(items, page, pageSize, total);
}

export async function getMyAssignments(
  subject: AssignmentSubject,
  query: AssignmentListQuery,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ASSIGNED)) {
    throw actionForbidden();
  }

  const filters: Prisma.AssignmentWhereInput[] = [{ assignedToUserId: subject.userId }];
  if (query.status) filters.push({ status: query.status });
  if (query.teamId) filters.push({ serviceTeamId: query.teamId });
  if (query.requestId) filters.push({ requestId: query.requestId });
  if (query.q) {
    filters.push({
      OR: [{ request: { referenceNumber: { contains: query.q, mode: "insensitive" } } }],
    });
  }

  const where: Prisma.AssignmentWhereInput = { AND: filters };
  const { page, pageSize, skip, take } = toPagination(query);

  const [items, total] = await Promise.all([
    assignmentRepository.list(where, skip, take),
    assignmentRepository.count(where),
  ]);

  return buildPaginatedData(items, page, pageSize, total);
}

export async function getAssignment(subject: AssignmentSubject, assignmentId: string) {
  const assignment = await assignmentRepository.findById(assignmentId);
  if (!assignment) throw assignmentNotFound();

  if (
    !canViewAssignment(subject, {
      technicianId: assignment.assignedToUser?.id ?? null,
      requesterId: assignment.request.requester.id,
    })
  ) {
    throw actionForbidden();
  }

  return assignment;
}

export async function getAssignmentHistory(
  subject: AssignmentSubject,
  assignmentId: string,
) {
  const access = await assignmentRepository.findForAccess(assignmentId);
  if (!access) throw assignmentNotFound();

  if (
    !canViewAssignment(subject, {
      technicianId: access.assignedToUserId,
      requesterId: access.request.requesterId,
    })
  ) {
    throw actionForbidden();
  }

  const history = await assignmentRepository.listHistoryByRequest(access.requestId);
  return decorateHistory(subject, history);
}

export async function listRequestAssignments(
  subject: AssignmentSubject,
  requestId: string,
) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) {
    throw new ApiError(404, "REQUEST_NOT_FOUND", "Service request was not found");
  }

  const resource = {
    requesterId: context.requesterId,
    currentAssigneeId: context.currentAssigneeId,
    activeAssignmentAssigneeIds: context.assignments
      .map((assignment) => assignment.assignedToUserId)
      .filter((value): value is string => Boolean(value)),
  };

  if (!canViewRequest(subject, resource)) throw actionForbidden();

  const history = await assignmentRepository.listHistoryByRequest(requestId);
  return decorateHistory(subject, history);
}
