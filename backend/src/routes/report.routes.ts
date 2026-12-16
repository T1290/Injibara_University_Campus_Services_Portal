import { Router } from "express";
import * as reportController from "../controllers/report.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizeAnyPermission, authorizePermission } from "../middleware/authorizePermission";
import { validateQuery } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { reportDetailQuerySchema, reportFilterSchema } from "../validators/report.validator";

const router = Router();

router.use(authenticate);

const reportAccess = authorizeAnyPermission(
  PERMISSIONS.REPORT_READ,
  PERMISSIONS.REPORT_READ_OPERATIONAL,
  PERMISSIONS.REPORT_READ_MANAGEMENT,
  PERMISSIONS.ADMIN_REPORTS,
);

router.get("/overview", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.overview));
router.get("/requests", reportAccess, validateQuery(reportDetailQuerySchema), asyncHandler(reportController.requests));
router.get("/requests/by-status", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.byStatus));
router.get("/requests/by-category", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.byCategory));
router.get("/requests/by-location", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.byLocation));
router.get("/requests/trends", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.trends));
router.get("/assignments", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.assignments));
router.get("/technician-performance", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.technicianPerformance));
router.get("/resolution-performance", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.resolutionPerformance));
router.get("/service-performance", reportAccess, validateQuery(reportFilterSchema), asyncHandler(reportController.servicePerformance));
router.get("/export", authorizePermission(PERMISSIONS.REPORT_EXPORT), validateQuery(reportFilterSchema), asyncHandler(reportController.exportCsv));

export default router;
