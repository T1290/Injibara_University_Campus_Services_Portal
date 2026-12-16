import { RequestStatus } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "./pagination.validator";

const progressStatusSchema = z.enum([RequestStatus.IN_PROGRESS, RequestStatus.ESCALATED]);

export const createWorkUpdateSchema = z.object({
  note: z.string().trim().min(3, "Describe the work performed").max(4000),
  progressStatus: progressStatusSchema.optional(),
  isInternal: z.boolean().optional(),
  supportRequested: z.boolean().optional(),
  escalationRequested: z.boolean().optional(),
  timeSpentMinutes: z.number().int().min(1).max(1440).optional(),
});

export const workUpdateListQuerySchema = paginationQuerySchema;

export const createClarificationSchema = z.object({
  question: z.string().trim().min(5, "Describe the information needed").max(2000),
});

export const respondClarificationSchema = z.object({
  response: z.string().trim().min(1, "Enter your response").max(4000),
});

export const submitResolutionSchema = z.object({
  problemIdentified: z.string().trim().min(5, "Describe the problem identified").max(4000),
  workCompleted: z.string().trim().min(5, "Describe the work completed").max(4000),
  outcome: z.string().trim().min(5, "Describe the final outcome").max(2000),
  notes: z.string().trim().max(4000).optional(),
});

export const rejectResolutionSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(2000),
});

export const closeRequestSchema = z.object({
  closureNote: z.string().trim().max(2000).optional(),
});

export const reopenRequestSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(2000),
});

export type CreateWorkUpdateInput = z.infer<typeof createWorkUpdateSchema>;
export type CreateClarificationInput = z.infer<typeof createClarificationSchema>;
export type RespondClarificationInput = z.infer<typeof respondClarificationSchema>;
export type SubmitResolutionInput = z.infer<typeof submitResolutionSchema>;
export type RejectResolutionInput = z.infer<typeof rejectResolutionSchema>;
export type CloseRequestInput = z.infer<typeof closeRequestSchema>;
export type ReopenRequestInput = z.infer<typeof reopenRequestSchema>;
