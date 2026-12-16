import { Router } from "express";
import * as notificationController from "../controllers/notification.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizePermission } from "../middleware/authorizePermission";
import { validateQuery } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import { notificationListQuerySchema } from "../validators/notification.validator";

const router = Router();

router.use(authenticate, authorizePermission(PERMISSIONS.NOTIFICATION_READ_OWN));

router.get("/", validateQuery(notificationListQuerySchema), asyncHandler(notificationController.list));
router.get("/unread-count", asyncHandler(notificationController.unreadCount));

// PATCH is the documented contract; POST is retained for the existing frontend.
router.patch("/read-all", asyncHandler(notificationController.markAllRead));
router.post("/read-all", asyncHandler(notificationController.markAllRead));

router.patch(
  "/:notificationId/read",
  validateUuidParam("notificationId"),
  asyncHandler(notificationController.markRead),
);

export default router;
