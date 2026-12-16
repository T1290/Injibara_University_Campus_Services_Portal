import { AssignmentStatus, RequestStatus } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "./pagination.validator";

const requestStatusSchema = z.enum(
  Object.values(RequestStatus) as [RequestStatus, ...RequestStatus[]],
);
const assignmentStatusSchema = z.enum(
  Object.values(AssignmentStatus) as [AssignmentStatus, ...AssignmentStatus[]],
);

export const assignRequestSchema = z.object({
  serviceTeamId: z.string().uuid("A valid service team is required"),
  assignedToUserId: z.string().uuid("A valid technician is required"),
  assignmentNote: z.string().trim().max(2000).optional().nullable(),
});

export const assignRequestByIdSchema = assignRequestSchema.extend({
  requestId: z.string().uuid("A valid request is required"),
});

export const reassignRequestSchema = assignRequestSchema.extend({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(2000),
});

export const declineAssignmentSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(2000),
});

export const changeRequestStatusSchema = z.object({
  status: requestStatusSchema,
  reason: z.string().trim().max(2000).optional(),
  note: z.string().trim().max(2000).optional(),
});

export const assignmentListQuerySchema = paginationQuerySchema.extend({
  status: assignmentStatusSchema.optional(),
  technicianId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  requestId: z.string().uuid().optional(),
  q: z.string().trim().max(200).optional(),
});

export type AssignRequestInput = z.infer<typeof assignRequestSchema>;
export type AssignRequestByIdInput = z.infer<typeof assignRequestByIdSchema>;
export type ReassignRequestInput = z.infer<typeof reassignRequestSchema>;
export type DeclineAssignmentInput = z.infer<typeof declineAssignmentSchema>;
export type ChangeRequestStatusInput = z.infer<typeof changeRequestStatusSchema>;
export type AssignmentListQuery = z.infer<typeof assignmentListQuerySchema>;
