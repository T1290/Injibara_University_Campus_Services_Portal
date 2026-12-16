import { Router } from "express";
import * as assignmentController from "../controllers/assignment.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizeAnyPermission, authorizePermission } from "../middleware/authorizePermission";
import { validateBody, validateQuery } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import {
  assignRequestByIdSchema,
  assignmentListQuerySchema,
  declineAssignmentSchema,
  reassignRequestSchema,
} from "../validators/assignment.validator";

const router = Router();

router.use(authenticate);

const readPermissions = [
  PERMISSIONS.REQUEST_READ_ALL,
  PERMISSIONS.REQUEST_READ_OVERSIGHT,
  PERMISSIONS.REQUEST_READ_ASSIGNED,
  PERMISSIONS.REQUEST_READ_OWN,
  PERMISSIONS.ADMIN_REQUESTS,
] as const;

router.get(
  "/my",
  authorizePermission(PERMISSIONS.REQUEST_READ_ASSIGNED),
  validateQuery(assignmentListQuerySchema),
  asyncHandler(assignmentController.my),
);

router.get(
  "/",
  authorizeAnyPermission(...readPermissions),
  validateQuery(assignmentListQuerySchema),
  asyncHandler(assignmentController.list),
);

router.post(
  "/",
  authorizePermission(PERMISSIONS.REQUEST_ASSIGN),
  validateBody(assignRequestByIdSchema),
  asyncHandler(assignmentController.assign),
);

router.get(
  "/:assignmentId/history",
  authorizeAnyPermission(...readPermissions),
  validateUuidParam("assignmentId"),
  asyncHandler(assignmentController.history),
);

router.get(
  "/:assignmentId",
  authorizeAnyPermission(...readPermissions),
  validateUuidParam("assignmentId"),
  asyncHandler(assignmentController.detail),
);

router.post(
  "/:assignmentId/reassign",
  authorizePermission(PERMISSIONS.REQUEST_ASSIGN),
  validateUuidParam("assignmentId"),
  validateBody(reassignRequestSchema),
  asyncHandler(assignmentController.reassignById),
);

router.patch(
  "/:assignmentId/accept",
  authorizePermission(PERMISSIONS.ASSIGNMENT_RESPOND),
  validateUuidParam("assignmentId"),
  asyncHandler(assignmentController.accept),
);

router.post(
  "/:assignmentId/accept",
  authorizePermission(PERMISSIONS.ASSIGNMENT_RESPOND),
  validateUuidParam("assignmentId"),
  asyncHandler(assignmentController.accept),
);

router.patch(
  "/:assignmentId/decline",
  authorizePermission(PERMISSIONS.ASSIGNMENT_RESPOND),
  validateUuidParam("assignmentId"),
  validateBody(declineAssignmentSchema),
  asyncHandler(assignmentController.decline),
);

router.post(
  "/:assignmentId/decline",
  authorizePermission(PERMISSIONS.ASSIGNMENT_RESPOND),
  validateUuidParam("assignmentId"),
  validateBody(declineAssignmentSchema),
  asyncHandler(assignmentController.decline),
);

export default router;
