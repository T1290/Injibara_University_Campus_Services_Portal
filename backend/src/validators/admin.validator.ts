import { UserAccountStatus } from "@prisma/client";
import { z } from "zod";
import { ALL_ROLE_CODES } from "../constants/roles";
import { paginationQuerySchema } from "./pagination.validator";

const roleCodeSchema = z.enum(ALL_ROLE_CODES as [string, ...string[]]);
const accountStatusSchema = z.enum(
  Object.values(UserAccountStatus) as [UserAccountStatus, ...UserAccountStatus[]],
);
const emailSchema = z.string().trim().min(1).max(255).email().transform((value) => value.toLowerCase());
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72)
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");
const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();

export const adminUserListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  role: z.string().trim().max(50).optional(),
  status: accountStatusSchema.optional(),
});

const inuEmailSchema = emailSchema.refine(
  (value) => value.endsWith("@inu.edu.et"),
  "Use a university email address ending with @inu.edu.et",
);

export const createAdminUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: inuEmailSchema,
  // Optional: when omitted the system generates a temporary credential.
  password: passwordSchema.optional(),
  universityId: z.string().trim().min(3, "University ID is required").max(50),
  phoneNumber: optionalText(30),
  department: optionalText(150),
  status: accountStatusSchema.default("ACTIVE"),
  roleCodes: z.array(roleCodeSchema).min(1, "Assign at least one role").max(8),
});

export const updateAdminUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150).optional(),
    email: emailSchema.optional(),
    universityId: optionalText(50),
    phoneNumber: optionalText(30),
    department: optionalText(150),
  })
  .refine(
    (value) =>
      value.fullName !== undefined ||
      value.email !== undefined ||
      value.universityId !== undefined ||
      value.phoneNumber !== undefined ||
      value.department !== undefined,
    { message: "Provide at least one field to update" },
  );

export const updateAdminUserStatusSchema = z.object({
  status: accountStatusSchema,
});

export const updateAdminUserRolesSchema = z.object({
  roleCodes: z.array(roleCodeSchema).min(1, "Assign at least one role").max(8),
});

export const categoryCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Z][A-Z0-9_]*$/, "Use uppercase letters, digits and underscores"),
  name: z.string().trim().min(2).max(100),
  description: optionalText(255),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
});

export const categoryUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: optionalText(255),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field" });

export const locationCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  building: optionalText(100),
  block: optionalText(100),
  description: optionalText(255),
  isActive: z.boolean().optional(),
});

export const locationUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    building: optionalText(100),
    block: optionalText(100),
    description: optionalText(255),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field" });

export const teamCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: optionalText(255),
  categoryId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const teamUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: optionalText(255),
    categoryId: z.string().uuid().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field" });

export const teamMembersSchema = z.object({
  technicianIds: z.array(z.string().uuid()).max(200),
});

export const auditLogListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  entityType: z.string().trim().max(100).optional(),
  from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date").optional(),
  to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date").optional(),
});

const noticeDateSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date");

export const noticeCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(10000),
  expiresAt: noticeDateSchema.optional().nullable(),
});

export const noticeUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(5).max(10000).optional(),
    expiresAt: noticeDateSchema.optional().nullable(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field" });

export const noticePublishSchema = z.object({ isPublished: z.boolean() });

export const noticeListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  isPublished: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});

export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;
export type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>;
export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>;
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type LocationCreateInput = z.infer<typeof locationCreateSchema>;
export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;
export type TeamCreateInput = z.infer<typeof teamCreateSchema>;
export type TeamUpdateInput = z.infer<typeof teamUpdateSchema>;
export type AuditLogListQuery = z.infer<typeof auditLogListQuerySchema>;
