import { AssignmentStatus, Prisma, ResolutionStatus } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

const userSummarySelect = {
  id: true,
  fullName: true,
  department: true,
} satisfies Prisma.UserSelect;

const activeAssignmentSelect = {
  id: true,
  assignedToUserId: true,
  acceptedAt: true,
  status: true,
} satisfies Prisma.AssignmentSelect;

const requestForWorkSelect = {
  id: true,
  referenceNumber: true,
  title: true,
  status: true,
  requesterId: true,
  currentAssigneeId: true,
  currentTeamId: true,
  clarificationMessage: true,
  resolvedAt: true,
  closedAt: true,
  assignments: {
    where: { status: AssignmentStatus.ACTIVE },
    orderBy: { assignedAt: "desc" },
    select: activeAssignmentSelect,
  },
} satisfies Prisma.ServiceRequestSelect;

const workUpdateSelect = {
  id: true,
  requestId: true,
  assignmentId: true,
  note: true,
  progressStatus: true,
  isInternal: true,
  supportRequested: true,
  escalationRequested: true,
  timeSpentMinutes: true,
  createdAt: true,
  author: { select: userSummarySelect },
  assignment: {
    select: { id: true, serviceTeam: { select: { id: true, name: true } } },
  },
} satisfies Prisma.WorkUpdateSelect;

const clarificationSelect = {
  id: true,
  requestId: true,
  assignmentId: true,
  question: true,
  status: true,
  response: true,
  respondedAt: true,
  createdAt: true,
  updatedAt: true,
  requestedBy: { select: userSummarySelect },
  respondedBy: { select: userSummarySelect },
} satisfies Prisma.ClarificationSelect;

const clarificationAccessSelect = {
  id: true,
  requestId: true,
  assignmentId: true,
  requestedById: true,
  status: true,
  request: {
    select: {
      id: true,
      referenceNumber: true,
      requesterId: true,
      status: true,
      currentAssigneeId: true,
      assignments: {
        where: { status: AssignmentStatus.ACTIVE },
        select: activeAssignmentSelect,
      },
    },
  },
} satisfies Prisma.ClarificationSelect;

const resolutionSelect = {
  id: true,
  requestId: true,
  assignmentId: true,
  problemIdentified: true,
  workCompleted: true,
  outcome: true,
  notes: true,
  status: true,
  reviewReason: true,
  submittedAt: true,
  reviewedAt: true,
  submittedBy: { select: userSummarySelect },
  reviewedBy: { select: userSummarySelect },
} satisfies Prisma.ResolutionSelect;

const resolutionAccessSelect = {
  id: true,
  requestId: true,
  assignmentId: true,
  submittedById: true,
  status: true,
  request: {
    select: {
      id: true,
      referenceNumber: true,
      requesterId: true,
      status: true,
      assignments: {
        where: { status: AssignmentStatus.ACTIVE },
        select: activeAssignmentSelect,
      },
    },
  },
} satisfies Prisma.ResolutionSelect;

export type RequestForWork = Prisma.ServiceRequestGetPayload<{
  select: typeof requestForWorkSelect;
}>;
export type WorkUpdateRecord = Prisma.WorkUpdateGetPayload<{ select: typeof workUpdateSelect }>;
export type ClarificationRecord = Prisma.ClarificationGetPayload<{
  select: typeof clarificationSelect;
}>;
export type ClarificationAccessRecord = Prisma.ClarificationGetPayload<{
  select: typeof clarificationAccessSelect;
}>;
export type ResolutionRecord = Prisma.ResolutionGetPayload<{ select: typeof resolutionSelect }>;
export type ResolutionAccessRecord = Prisma.ResolutionGetPayload<{
  select: typeof resolutionAccessSelect;
}>;

export const workRepository = {
  runInTransaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => work(tx));
  },

  findRequestForWork(tx: DbClient, requestId: string): Promise<RequestForWork | null> {
    return tx.serviceRequest.findUnique({
      where: { id: requestId },
      select: requestForWorkSelect,
    });
  },

  createWorkUpdate(
    tx: DbClient,
    data: Prisma.WorkUpdateUncheckedCreateInput,
  ): Promise<WorkUpdateRecord> {
    return tx.workUpdate.create({ data, select: workUpdateSelect });
  },

  listWorkUpdates(
    requestId: string,
    skip: number,
    take: number,
    scope: Prisma.WorkUpdateWhereInput = {},
  ): Promise<WorkUpdateRecord[]> {
    return prisma.workUpdate.findMany({
      where: { requestId, ...scope },
      select: workUpdateSelect,
      orderBy: { createdAt: "asc" },
      skip,
      take,
    });
  },

  countWorkUpdates(requestId: string, scope: Prisma.WorkUpdateWhereInput = {}): Promise<number> {
    return prisma.workUpdate.count({ where: { requestId, ...scope } });
  },

  createClarification(
    tx: DbClient,
    data: Prisma.ClarificationUncheckedCreateInput,
  ): Promise<ClarificationRecord> {
    return tx.clarification.create({ data, select: clarificationSelect });
  },

  findOpenClarification(tx: DbClient, requestId: string) {
    return tx.clarification.findFirst({
      where: { requestId, status: "OPEN" },
      select: { id: true },
    });
  },

  findClarificationForAccess(
    tx: DbClient,
    clarificationId: string,
  ): Promise<ClarificationAccessRecord | null> {
    return tx.clarification.findUnique({
      where: { id: clarificationId },
      select: clarificationAccessSelect,
    });
  },

  respondToClarification(
    tx: DbClient,
    clarificationId: string,
    respondedById: string,
    response: string,
  ) {
    return tx.clarification.updateMany({
      where: { id: clarificationId, status: "OPEN" },
      data: {
        status: "ANSWERED",
        response,
        respondedById,
        respondedAt: new Date(),
      },
    });
  },

  listClarifications(requestId: string): Promise<ClarificationRecord[]> {
    return prisma.clarification.findMany({
      where: { requestId },
      select: clarificationSelect,
      orderBy: { createdAt: "asc" },
    });
  },

  createResolution(
    tx: DbClient,
    data: Prisma.ResolutionUncheckedCreateInput,
  ): Promise<ResolutionRecord> {
    return tx.resolution.create({ data, select: resolutionSelect });
  },

  findResolutionForAccess(
    tx: DbClient,
    resolutionId: string,
  ): Promise<ResolutionAccessRecord | null> {
    return tx.resolution.findUnique({
      where: { id: resolutionId },
      select: resolutionAccessSelect,
    });
  },

  findSubmittedResolution(tx: DbClient, requestId: string) {
    return tx.resolution.findFirst({
      where: { requestId, status: ResolutionStatus.SUBMITTED },
      select: { id: true },
    });
  },

  reviewResolution(
    tx: DbClient,
    resolutionId: string,
    reviewedById: string,
    status: "APPROVED" | "REJECTED",
    reviewReason?: string | null,
  ) {
    return tx.resolution.updateMany({
      where: { id: resolutionId, status: ResolutionStatus.SUBMITTED },
      data: {
        status,
        reviewedById,
        reviewedAt: new Date(),
        reviewReason: reviewReason ?? null,
      },
    });
  },

  countApprovedResolutions(requestId: string): Promise<number> {
    return prisma.resolution.count({
      where: { requestId, status: ResolutionStatus.APPROVED },
    });
  },

  listResolutions(requestId: string): Promise<ResolutionRecord[]> {
    return prisma.resolution.findMany({
      where: { requestId },
      select: resolutionSelect,
      orderBy: { submittedAt: "asc" },
    });
  },

  completeActiveAssignment(tx: DbClient, requestId: string, reason: string) {
    return tx.assignment.updateMany({
      where: { requestId, status: AssignmentStatus.ACTIVE },
      data: { status: AssignmentStatus.COMPLETED, completedAt: new Date(), reason },
    });
  },

  releaseActiveAssignment(tx: DbClient, requestId: string, reason: string) {
    return tx.assignment.updateMany({
      where: { requestId, status: AssignmentStatus.ACTIVE },
      data: { status: AssignmentStatus.REASSIGNED, unassignedAt: new Date(), reason },
    });
  },
};
