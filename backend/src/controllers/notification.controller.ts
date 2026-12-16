import type { Request, Response } from "express";
import * as notificationService from "../services/notification.service";
import { sendSuccess } from "../utils/response";
import type { NotificationListQuery } from "../validators/notification.validator";

export async function list(req: Request, res: Response) {
  const data = await notificationService.listNotifications(
    req.auth!.userId,
    req.query as unknown as NotificationListQuery,
  );
  sendSuccess(res, data);
}

export async function unreadCount(req: Request, res: Response) {
  const data = await notificationService.getUnreadCount(req.auth!.userId);
  sendSuccess(res, data);
}

export async function markRead(req: Request, res: Response) {
  const data = await notificationService.markNotificationRead(
    req.auth!.userId,
    req.params.notificationId,
  );
  sendSuccess(res, data);
}

export async function markAllRead(req: Request, res: Response) {
  const data = await notificationService.markAllNotificationsRead(req.auth!.userId);
  sendSuccess(res, data);
}
