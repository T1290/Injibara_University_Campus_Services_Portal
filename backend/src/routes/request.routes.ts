import { Router } from "express";
import * as requestController from "../controllers/request.controller";
import * as assignmentController from "../controllers/assignment.controller";
import * as workController from "../controllers/work.controller";
import * as attachmentController from "../controllers/attachment.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizeAnyPermission, authorizePermission } from "../middleware/authorizePermission";
import { uploadAttachments } from "../middleware/upload";
import { validateBody, validateQuery } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import {
  assignRequestSchema,
  reassignRequestSchema,
} from "../validators/assignment.validator";
import {
  cancelRequestSchema,
  createRequestSchema,
  listRequestsQuerySchema,
  updateRequestSchema,
} from "../validators/request.validator";
import {
  closeRequestSchema,
  createClarificationSchema,
  createWorkUpdateSchema,
  reopenRequestSchema,
  submitResolutionSchema,
  workUpdateListQuerySchema,
} from "../validators/work.validator";

const router = Router();

router.use(authenticate);

const requestReadPermissions = [
  PERMISSIONS.REQUEST_READ_OWN,
  PERMISSIONS.REQUEST_READ_ALL,
  PERMISSIONS.REQUEST_READ_ASSIGNED,
  PERMISSIONS.REQUEST_READ_OVERSIGHT,
  PERMISSIONS.ADMIN_REQUESTS,
] as const;

router.post(
  "/",
  authorizePermission(PERMISSIONS.REQUEST_CREATE),
  validateBody(createRequestSchema),
  asyncHandler(requestController.create),
);

router.get(
  "/",
  authorizeAnyPermission(...requestReadPermissions),
  validateQuery(listRequestsQuerySchema),
  asyncHandler(requestController.list),
);

router.get(
  "/:requestId/history",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(requestController.history),
);

// Attachments (requester uploads; anyone with request access may read/download)
router.post(
  "/:requestId/attachments",
  validateUuidParam("requestId"),
  attachmentController.authorizeUpload,
  uploadAttachments,
  asyncHandler(attachmentController.upload),
);

router.get(
  "/:requestId/attachments",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(attachmentController.list),
);

router.get(
  "/:requestId/attachments/:attachmentId/download",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  validateUuidParam("attachmentId"),
  asyncHandler(attachmentController.download),
);

router.post(
  "/:requestId/assignments/reassign",
  authorizePermission(PERMISSIONS.REQUEST_ASSIGN),
  validateUuidParam("requestId"),
  validateBody(reassignRequestSchema),
  asyncHandler(assignmentController.reassign),
);

router.post(
  "/:requestId/assignments",
  authorizePermission(PERMISSIONS.REQUEST_ASSIGN),
  validateUuidParam("requestId"),
  validateBody(assignRequestSchema),
  asyncHandler(assignmentController.assign),
);

router.get(
  "/:requestId/assignments",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(assignmentController.requestAssignments),
);

router.post(
  "/:requestId/work-updates",
  authorizePermission(PERMISSIONS.REQUEST_WORK),
  validateUuidParam("requestId"),
  validateBody(createWorkUpdateSchema),
  asyncHandler(workController.createWorkUpdate),
);

router.get(
  "/:requestId/work-updates",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  validateQuery(workUpdateListQuerySchema),
  asyncHandler(workController.listWorkUpdates),
);

router.post(
  "/:requestId/clarifications",
  authorizePermission(PERMISSIONS.REQUEST_CLARIFY),
  validateUuidParam("requestId"),
  validateBody(createClarificationSchema),
  asyncHandler(workController.createClarification),
);

router.get(
  "/:requestId/clarifications",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(workController.listClarifications),
);

router.post(
  "/:requestId/resolutions",
  authorizePermission(PERMISSIONS.REQUEST_RESOLVE),
  validateUuidParam("requestId"),
  validateBody(submitResolutionSchema),
  asyncHandler(workController.submitResolution),
);

router.get(
  "/:requestId/resolutions",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(workController.listResolutions),
);

router.post(
  "/:requestId/close",
  authorizePermission(PERMISSIONS.REQUEST_CLOSE),
  validateUuidParam("requestId"),
  validateBody(closeRequestSchema),
  asyncHandler(workController.closeRequest),
);

router.post(
  "/:requestId/reopen",
  authorizePermission(PERMISSIONS.REQUEST_REOPEN),
  validateUuidParam("requestId"),
  validateBody(reopenRequestSchema),
  asyncHandler(workController.reopenRequest),
);

router.get(
  "/:requestId/work-history",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(workController.workHistory),
);

router.get(
  "/:requestId",
  authorizeAnyPermission(...requestReadPermissions),
  validateUuidParam("requestId"),
  asyncHandler(requestController.detail),
);

router.patch(
  "/:requestId",
  validateUuidParam("requestId"),
  validateBody(updateRequestSchema),
  asyncHandler(requestController.update),
);

router.post(
  "/:requestId/cancel",
  validateUuidParam("requestId"),
  validateBody(cancelRequestSchema),
  asyncHandler(requestController.cancel),
);

export default router;
