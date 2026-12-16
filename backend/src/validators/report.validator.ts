import { RequestPriority, RequestStatus } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "./pagination.validator";

const dateSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date");

const filterShape = {
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  categoryId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  status: z
    .enum(Object.values(RequestStatus) as [RequestStatus, ...RequestStatus[]])
    .optional(),
  priority: z
    .enum(Object.values(RequestPriority) as [RequestPriority, ...RequestPriority[]])
    .optional(),
  technicianId: z.string().uuid().optional(),
  reference: z.string().trim().max(50).optional(),
};

function dateRangeIsValid(value: { from?: string; to?: string }): boolean {
  if (!value.from || !value.to) return true;
  return new Date(value.from).getTime() <= new Date(value.to).getTime();
}

const dateRangeOptions = {
  message: "The start date must be before the end date",
  path: ["to"],
};

export const reportFilterSchema = z.object(filterShape).refine(dateRangeIsValid, dateRangeOptions);
export const reportDetailQuerySchema = paginationQuerySchema
  .extend(filterShape)
  .refine(dateRangeIsValid, dateRangeOptions);

export type ReportFilters = z.infer<typeof reportFilterSchema>;
export type ReportDetailQuery = z.infer<typeof reportDetailQuerySchema>;
