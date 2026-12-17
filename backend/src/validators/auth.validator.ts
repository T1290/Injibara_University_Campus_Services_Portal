import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(255, "Email is too long")
  .email("A valid email address is required")
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(72, "Password is too long"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(72),
  newPassword: passwordSchema,
});

export const completePasswordResetSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6,12}$/, "Reset code must be 6 to 12 digits"),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetTokenSchema = z
  .string()
  .trim()
  .min(20, "A valid reset token is required")
  .max(200, "Reset token is too long");

export const resetTokenQuerySchema = z.object({ token: resetTokenSchema });

export const resetPasswordSchema = z.object({
  token: resetTokenSchema,
  newPassword: passwordSchema,
});

export const invalidateResetCodeSchema = z.object({
  reason: z.string().trim().max(255).optional(),
});
