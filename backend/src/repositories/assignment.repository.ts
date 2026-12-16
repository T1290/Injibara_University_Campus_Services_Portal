import { AssignmentStatus, Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

const staffSummarySelect = {
  id: true,
  fullName: true,
  department: true,
} satisfies Prisma.UserSelect;

const assignmentSummarySelect = {
  id: true,
  requestId: true,
  status: true,
  assignmentNote: true,
  reason: true,
  assignedAt: true,
  acceptedAt: true,
  completedAt: true,
  unassignedAt: true,
  createdAt: true,
  updatedAt: true,
  assignedToUser: { select: staffSummarySelect },
  serviceTeam: { select: { id: true, name: true } },
  assignedByUser: { select: { id: true, fullName: true } },
  request: {
    select: {
      id: true,
      referenceNumber: true,
      title: true,
      status: true,
      priority: true,
      requester: { select: { id: true, fullName: true } },
      category: { select: { id: true, code: true, name: true } },
    },
  },
} satisfies Prisma.AssignmentSelect;

const assignmentAccessSelect = {
  id: true,
  requestId: true,
  assignedToUserId: true,
  serviceTeamId: true,
  assignedByUserId: true,
  status: true,
  acceptedAt: true,
  completedAt: true,
  unassignedAt: true,
  request: {
    select: {
      id: true,
      referenceNumber: true,
      status: true,
      requesterId: true,
      categoryId: true,
      currentAssigneeId: true,
      currentTeamId: true,
    },
  },
} satisfies Prisma.AssignmentSelect;

const assignmentHistorySelect = {
  id: true,
  status: true,
  reason: true,
  assignmentNote: true,
  assignedAt: true,
  acceptedAt: true,
  completedAt: true,
  unassignedAt: true,
  assignedToUser: { select: staffSummarySelect },
  serviceTeam: { select: { id: true, name: true } },
  assignedByUser: { select: { id: true, fullName: true } },
} satisfies Prisma.AssignmentSelect;

const requestForAssignmentSelect = {
  id: true,
  referenceNumber: true,
  title: true,
  status: true,
  categoryId: true,
  requesterId: true,
  currentAssigneeId: true,
  currentTeamId: true,
} satisfies Prisma.ServiceRequestSelect;

const technicianRolesSelect = {
  where: { isActive: true },
  select: { role: { select: { code: true } } },
} satisfies Prisma.UserRoleFindManyArgs;

const technicianEligibilitySelect = {
  id: true,
  fullName: true,
  status: true,
  roles: technicianRolesSelect,
  teamMemberships: {
    select: { serviceTeamId: true, isActive: true },
  },
} satisfies Prisma.UserSelect;

const activeAssignmentSelect = {
  id: true,
  assignedToUserId: true,
  serviceTeamId: true,
  status: true,
  assignedAt: true,
} satisfies Prisma.AssignmentSelect;

export type AssignmentSummary = Prisma.AssignmentGetPayload<{
  select: typeof assignmentSummarySelect;
}>;
export type AssignmentAccessRecord = Prisma.AssignmentGetPayload<{
  select: typeof assignmentAccessSelect;
}>;
export type AssignmentHistoryEntry = Prisma.AssignmentGetPayload<{
  select: typeof assignmentHistorySelect;
}>;
export type RequestForAssignment = Prisma.ServiceRequestGetPayload<{
  select: typeof requestForAssignmentSelect;
}>;
export type TechnicianEligibilityRecord = Prisma.UserGetPayload<{
  select: typeof technicianEligibilitySelect;
}>;
export type ActiveAssignment = Prisma.AssignmentGetPayload<{
  select: typeof activeAssignmentSelect;
}>;

export const assignmentRepository = {
  runInTransaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => work(tx));
  },

  create(
    tx: DbClient,
    data: Prisma.AssignmentUncheckedCreateInput,
  ): Promise<AssignmentSummary> {
    return tx.assignment.create({ data, select: assignmentSummarySelect });
  },

  findById(assignmentId: string): Promise<AssignmentSummary | null> {
    return prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: assignmentSummarySelect,
    });
  },

  findForAccess(assignmentId: string): Promise<AssignmentAccessRecord | null> {
    return prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: assignmentAccessSelect,
    });
  },

  findForMutation(tx: DbClient, assignmentId: string): Promise<AssignmentAccessRecord | null> {
    return tx.assignment.findUnique({
      where: { id: assignmentId },
      select: assignmentAccessSelect,
    });
  },

  findRequestForAssignment(
    tx: DbClient,
    requestId: string,
  ): Promise<RequestForAssignment | null> {
    return tx.serviceRequest.findUnique({
      where: { id: requestId },
      select: requestForAssignmentSelect,
    });
  },

  findActiveByRequest(tx: DbClient, requestId: string): Promise<ActiveAssignment | null> {
    return tx.assignment.findFirst({
      where: {
        requestId,
        status: AssignmentStatus.ACTIVE,
        completedAt: null,
        unassignedAt: null,
      },
      orderBy: { assignedAt: "desc" },
      select: activeAssignmentSelect,
    });
  },

  updateMany(
    tx: DbClient,
    where: Prisma.AssignmentWhereInput,
    data: Prisma.AssignmentUpdateManyMutationInput,
  ) {
    return tx.assignment.updateMany({ where, data });
  },

  findTechnicianEligibility(
    technicianId: string,
    teamId: string,
  ): Promise<TechnicianEligibilityRecord | null> {
    return prisma.user.findUnique({
      where: { id: technicianId },
      select: {
        ...technicianEligibilitySelect,
        teamMemberships: {
          where: { serviceTeamId: teamId },
          select: { serviceTeamId: true, isActive: true },
        },
      },
    });
  },

  list(
    where: Prisma.AssignmentWhereInput,
    skip: number,
    take: number,
  ): Promise<AssignmentSummary[]> {
    return prisma.assignment.findMany({
      where,
      select: assignmentSummarySelect,
      orderBy: { assignedAt: "desc" },
      skip,
      take,
    });
  },

  count(where: Prisma.AssignmentWhereInput): Promise<number> {
    return prisma.assignment.count({ where });
  },

  listHistoryByRequest(requestId: string): Promise<AssignmentHistoryEntry[]> {
    return prisma.assignment.findMany({
      where: { requestId },
      select: assignmentHistorySelect,
      orderBy: { assignedAt: "asc" },
    });
  },
};
