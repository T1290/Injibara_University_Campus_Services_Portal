import { Router } from "express";
import * as workController from "../controllers/work.controller";
import { authenticate } from "../middleware/authenticate";
import { validateBody } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import { respondClarificationSchema } from "../validators/work.validator";

const router = Router();

router.use(authenticate);

router.post(
  "/:clarificationId/respond",
  validateUuidParam("clarificationId"),
  validateBody(respondClarificationSchema),
  asyncHandler(workController.respondClarification),
);

export default router;
