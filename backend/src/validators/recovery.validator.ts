import { z } from "zod";
import { paginationQuerySchema } from "./pagination.validator";

export const RECOVERY_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
] as const;

export const recoveryListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(RECOVERY_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
});

export const recoveryUpdateSchema = z.object({
  status: z.enum(RECOVERY_STATUSES),
  note: z.string().trim().max(2000).optional(),
});

export type RecoveryListQuery = z.infer<typeof recoveryListQuerySchema>;
export type RecoveryUpdateInput = z.infer<typeof recoveryUpdateSchema>;
