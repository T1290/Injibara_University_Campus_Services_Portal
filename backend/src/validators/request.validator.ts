import { RequestPriority, RequestStatus } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "./pagination.validator";

const requestPrioritySchema = z.enum(
  Object.values(RequestPriority) as [RequestPriority, ...RequestPriority[]],
);
const requestStatusSchema = z.enum(
  Object.values(RequestStatus) as [RequestStatus, ...RequestStatus[]],
);

const dateQuerySchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date");

export const createRequestSchema = z.object({
  categoryId: z.string().uuid("Select a valid service category"),
  serviceId: z.string().uuid("Select a valid service").optional().nullable(),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200, "Title is too long"),
  description: z
    .string()
    .trim()
    .min(5, "Describe the problem in at least 5 characters")
    .max(4000, "Description is too long"),
  locationText: z
    .string()
    .trim()
    .min(2, "Enter a building, room or location detail")
    .max(255, "Location detail is too long"),
  campusLocationId: z.string().uuid("Select a valid campus location").optional().nullable(),
  priority: requestPrioritySchema.optional(),
});

const UPDATABLE_FIELDS = [
  "title",
  "description",
  "categoryId",
  "serviceId",
  "locationText",
  "campusLocationId",
  "priority",
  "status",
] as const;

export const updateRequestSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(5).max(4000).optional(),
    categoryId: z.string().uuid().optional(),
    serviceId: z.string().uuid().nullable().optional(),
    locationText: z.string().trim().min(2).max(255).optional(),
    campusLocationId: z.string().uuid().nullable().optional(),
    priority: requestPrioritySchema.optional(),
    status: requestStatusSchema.optional(),
    reason: z.string().trim().max(2000).optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .refine((value) => UPDATABLE_FIELDS.some((field) => value[field] !== undefined), {
    message: "Provide at least one field to update",
  });

export const cancelRequestSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(2000),
});

export const listRequestsQuerySchema = paginationQuerySchema.extend({
  status: requestStatusSchema.optional(),
  categoryId: z.string().uuid().optional(),
  priority: requestPrioritySchema.optional(),
  campusLocationId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  from: dateQuerySchema.optional(),
  to: dateQuerySchema.optional(),
  q: z.string().trim().max(200).optional(),
  sort: z.enum(["newest", "oldest"]).optional(),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type UpdateRequestInput = z.infer<typeof updateRequestSchema>;
export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;
