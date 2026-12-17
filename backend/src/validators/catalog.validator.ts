import { z } from "zod";

export const serviceListQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
});

export const serviceCreateSchema = z.object({
  categoryId: z.string().uuid("Select a valid service category"),
  name: z.string().trim().min(2, "Service name is required").max(120),
  description: z.string().trim().max(255).optional().nullable(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
});

export const serviceUpdateSchema = z
  .object({
    categoryId: z.string().uuid().optional(),
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(255).optional().nullable(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field" });

export type ServiceListQuery = z.infer<typeof serviceListQuerySchema>;
export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;
