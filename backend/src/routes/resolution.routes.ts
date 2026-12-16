import { Router } from "express";
import * as workController from "../controllers/work.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizePermission } from "../middleware/authorizePermission";
import { validateBody } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import { rejectResolutionSchema } from "../validators/work.validator";

const router = Router();

router.use(authenticate, authorizePermission(PERMISSIONS.RESOLUTION_REVIEW));

router.post(
  "/:resolutionId/approve",
  validateUuidParam("resolutionId"),
  asyncHandler(workController.approveResolution),
);

router.post(
  "/:resolutionId/reject",
  validateUuidParam("resolutionId"),
  validateBody(rejectResolutionSchema),
  asyncHandler(workController.rejectResolution),
);

export default router;
