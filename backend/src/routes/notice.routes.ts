import { Router } from "express";
import * as adminController from "../controllers/admin.controller";
import { authenticate } from "../middleware/authenticate";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.use(authenticate);

/** Active campus service notices (BR-11: only within posting and expiry dates). */
router.get("/", asyncHandler(adminController.listActiveNotices));

export default router;
