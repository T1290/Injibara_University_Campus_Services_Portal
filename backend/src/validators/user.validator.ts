import { z } from "zod";

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(150).optional(),
    phoneNumber: z.string().trim().max(30).optional().nullable(),
    // Self-service email editing is restricted to SYSTEM_ADMIN in the service.
    email: z.string().trim().email("Enter a valid email address").max(255).optional(),
  })
  .refine(
    (value) =>
      value.fullName !== undefined ||
      value.phoneNumber !== undefined ||
      value.email !== undefined,
    { message: "Provide at least one field to update" },
  );

export const notificationPreferencesSchema = z
  .object({
    requestUpdates: z.boolean().optional(),
    assignments: z.boolean().optional(),
    announcements: z.boolean().optional(),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    // English is the only implemented language; offering others would be fake.
    language: z.enum(["en"], { message: "Only English is currently available" }).optional(),
    notificationPreferences: notificationPreferencesSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one setting to update",
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;
