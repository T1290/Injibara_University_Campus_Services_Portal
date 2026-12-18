import { Router } from "express";
import * as adminController from "../controllers/admin.controller";
import * as adminPasswordResetController from "../controllers/adminPasswordReset.controller";
import * as reportController from "../controllers/report.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizePermission } from "../middleware/authorizePermission";
import { validateBody, validateQuery } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import {
  adminUserListQuerySchema,
  auditLogListQuerySchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  createAdminUserSchema,
  locationCreateSchema,
  locationUpdateSchema,
  noticeCreateSchema,
  noticeListQuerySchema,
  noticePublishSchema,
  noticeUpdateSchema,
  teamCreateSchema,
  teamMembersSchema,
  teamUpdateSchema,
  updateAdminUserRolesSchema,
  updateAdminUserSchema,
  updateAdminUserStatusSchema,
} from "../validators/admin.validator";
import { listRequestsQuerySchema } from "../validators/request.validator";
import { reportFilterSchema } from "../validators/report.validator";
import {
  recoveryListQuerySchema,
  recoveryUpdateSchema,
} from "../validators/recovery.validator";
import {
  serviceCreateSchema,
  serviceUpdateSchema,
} from "../validators/catalog.validator";

const router = Router();

router.use(authenticate);

// Overview, roles and audit
router.get(
  "/overview",
  authorizePermission(PERMISSIONS.ADMIN_OVERVIEW),
  asyncHandler(adminController.overview),
);

router.get(
  "/roles",
  authorizePermission(PERMISSIONS.ADMIN_ROLES),
  asyncHandler(adminController.roles),
);

router.get(
  "/audit-logs",
  authorizePermission(PERMISSIONS.ADMIN_AUDIT),
  validateQuery(auditLogListQuerySchema),
  asyncHandler(adminController.listAuditLogs),
);

// Users
router.get(
  "/users",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateQuery(adminUserListQuerySchema),
  asyncHandler(adminController.listUsers),
);

router.post(
  "/users",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateBody(createAdminUserSchema),
  asyncHandler(adminController.createUser),
);

router.get(
  "/users/:userId",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateUuidParam("userId"),
  asyncHandler(adminController.getUser),
);

router.patch(
  "/users/:userId",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateUuidParam("userId"),
  validateBody(updateAdminUserSchema),
  asyncHandler(adminController.updateUser),
);

router.patch(
  "/users/:userId/status",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateUuidParam("userId"),
  validateBody(updateAdminUserStatusSchema),
  asyncHandler(adminController.updateUserStatus),
);

router.put(
  "/users/:userId/roles",
  authorizePermission(PERMISSIONS.ADMIN_ROLES),
  validateUuidParam("userId"),
  validateBody(updateAdminUserRolesSchema),
  asyncHandler(adminController.updateUserRoles),
);

// Administrator-assisted password reset link (returned once, never stored raw)
router.post(
  "/users/:userId/reset-link",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateUuidParam("userId"),
  asyncHandler(adminPasswordResetController.issueResetLink),
);

// Password recovery inbox (messages submitted from the Forgot Password flow)
router.get(
  "/password-recovery-requests",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateQuery(recoveryListQuerySchema),
  asyncHandler(adminPasswordResetController.listRecovery),
);

router.get(
  "/password-recovery-requests/:requestId",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateUuidParam("requestId"),
  asyncHandler(adminPasswordResetController.getRecovery),
);

router.patch(
  "/password-recovery-requests/:requestId",
  authorizePermission(PERMISSIONS.ADMIN_USERS),
  validateUuidParam("requestId"),
  validateBody(recoveryUpdateSchema),
  asyncHandler(adminPasswordResetController.updateRecovery),
);

// Categories
router.get(
  "/categories",
  authorizePermission(PERMISSIONS.ADMIN_CATEGORIES),
  asyncHandler(adminController.listCategories),
);

router.post(
  "/categories",
  authorizePermission(PERMISSIONS.ADMIN_CATEGORIES),
  validateBody(categoryCreateSchema),
  asyncHandler(adminController.createCategory),
);

router.patch(
  "/categories/:categoryId",
  authorizePermission(PERMISSIONS.ADMIN_CATEGORIES),
  validateUuidParam("categoryId"),
  validateBody(categoryUpdateSchema),
  asyncHandler(adminController.updateCategory),
);

// Services
router.get(
  "/services",
  authorizePermission(PERMISSIONS.ADMIN_SERVICES),
  asyncHandler(adminController.listServices),
);

router.post(
  "/services",
  authorizePermission(PERMISSIONS.ADMIN_SERVICES),
  validateBody(serviceCreateSchema),
  asyncHandler(adminController.createService),
);

router.patch(
  "/services/:serviceId",
  authorizePermission(PERMISSIONS.ADMIN_SERVICES),
  validateUuidParam("serviceId"),
  validateBody(serviceUpdateSchema),
  asyncHandler(adminController.updateService),
);

// Locations
router.get(
  "/locations",
  authorizePermission(PERMISSIONS.ADMIN_LOCATIONS),
  asyncHandler(adminController.listLocations),
);

router.post(
  "/locations",
  authorizePermission(PERMISSIONS.ADMIN_LOCATIONS),
  validateBody(locationCreateSchema),
  asyncHandler(adminController.createLocation),
);

router.patch(
  "/locations/:locationId",
  authorizePermission(PERMISSIONS.ADMIN_LOCATIONS),
  validateUuidParam("locationId"),
  validateBody(locationUpdateSchema),
  asyncHandler(adminController.updateLocation),
);

// Teams and memberships
router.get(
  "/teams",
  authorizePermission(PERMISSIONS.ADMIN_TEAMS),
  asyncHandler(adminController.listTeams),
);

router.post(
  "/teams",
  authorizePermission(PERMISSIONS.ADMIN_TEAMS),
  validateBody(teamCreateSchema),
  asyncHandler(adminController.createTeam),
);

router.patch(
  "/teams/:teamId",
  authorizePermission(PERMISSIONS.ADMIN_TEAMS),
  validateUuidParam("teamId"),
  validateBody(teamUpdateSchema),
  asyncHandler(adminController.updateTeam),
);

router.get(
  "/teams/:teamId/members",
  authorizePermission(PERMISSIONS.ADMIN_TEAMS),
  validateUuidParam("teamId"),
  asyncHandler(adminController.getTeamMembers),
);

router.put(
  "/teams/:teamId/members",
  authorizePermission(PERMISSIONS.ADMIN_TEAMS),
  validateUuidParam("teamId"),
  validateBody(teamMembersSchema),
  asyncHandler(adminController.updateTeamMembers),
);

// Reports
router.get(
  "/reports",
  authorizePermission(PERMISSIONS.ADMIN_REPORTS),
  validateQuery(reportFilterSchema),
  asyncHandler(reportController.adminReport),
);

router.get(
  "/reports/export",
  authorizePermission(PERMISSIONS.REPORT_EXPORT),
  validateQuery(reportFilterSchema),
  asyncHandler(reportController.adminExport),
);

// Service notices
router.get(
  "/notices",
  authorizePermission(PERMISSIONS.ADMIN_NOTICES),
  validateQuery(noticeListQuerySchema),
  asyncHandler(adminController.listNotices),
);

router.post(
  "/notices",
  authorizePermission(PERMISSIONS.ADMIN_NOTICES),
  validateBody(noticeCreateSchema),
  asyncHandler(adminController.createNotice),
);

router.get(
  "/notices/:noticeId",
  authorizePermission(PERMISSIONS.ADMIN_NOTICES),
  validateUuidParam("noticeId"),
  asyncHandler(adminController.getNotice),
);

router.patch(
  "/notices/:noticeId",
  authorizePermission(PERMISSIONS.ADMIN_NOTICES),
  validateUuidParam("noticeId"),
  validateBody(noticeUpdateSchema),
  asyncHandler(adminController.updateNotice),
);

router.patch(
  "/notices/:noticeId/publish",
  authorizePermission(PERMISSIONS.NOTICE_PUBLISH),
  validateUuidParam("noticeId"),
  validateBody(noticePublishSchema),
  asyncHandler(adminController.publishNotice),
);

router.patch(
  "/notices/:noticeId/status",
  authorizePermission(PERMISSIONS.NOTICE_PUBLISH),
  validateUuidParam("noticeId"),
  validateBody(noticePublishSchema),
  asyncHandler(adminController.publishNotice),
);

// Read-only request monitoring
router.get(
  "/requests",
  authorizePermission(PERMISSIONS.ADMIN_REQUESTS),
  validateQuery(listRequestsQuerySchema),
  asyncHandler(adminController.listRequests),
);

router.get(
  "/requests/:requestId",
  authorizePermission(PERMISSIONS.ADMIN_REQUESTS),
  validateUuidParam("requestId"),
  asyncHandler(adminController.getRequest),
);

export default router;
