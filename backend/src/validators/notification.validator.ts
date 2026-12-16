import { NotificationType } from "@prisma/client";
import { z } from "zod";
import { paginationQuerySchema } from "./pagination.validator";

const notificationTypeSchema = z.enum(
  Object.values(NotificationType) as [NotificationType, ...NotificationType[]],
);

const booleanQuerySchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

export const notificationListQuerySchema = paginationQuerySchema.extend({
  unread: booleanQuerySchema.optional(),
  isRead: booleanQuerySchema.optional(),
  type: notificationTypeSchema.optional(),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
