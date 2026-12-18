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

export const loginSchema = z
  .object({
    // `identifier` accepts a CampServe ID or an email address; `email` is kept
    // as a backward-compatible alias for existing clients.
    identifier: z.string().trim().min(1).max(255).optional(),
    email: z.string().trim().min(1).max(255).optional(),
    password: z.string().min(1, "Password is required").max(72, "Password is too long"),
  })
  .refine((value) => Boolean(value.identifier || value.email), {
    message: "Enter your university email or CampServe ID",
    path: ["identifier"],
  })
  .transform((value) => ({
    identifier: (value.identifier ?? value.email ?? "").trim(),
    password: value.password,
  }));

export const firstLoginPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(12, "Use at least 12 characters")
    .max(72, "Password must be at most 72 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(72),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z
  .object({
    email: emailSchema.optional(),
    universityId: z.string().trim().min(2, "Enter your university ID").max(50).optional(),
    message: z
      .string()
      .trim()
      .max(2000, "Message is too long")
      .optional(),
  })
  .refine((value) => Boolean(value.email) !== Boolean(value.universityId), {
    message: "Provide either your university email address or your university ID",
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

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
