import { Router } from "express";
import * as catalogController from "../controllers/catalog.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizePermission } from "../middleware/authorizePermission";
import { validateQuery } from "../middleware/validate";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";
import { serviceListQuerySchema } from "../validators/catalog.validator";

const router = Router();

router.use(authenticate, authorizePermission(PERMISSIONS.CATALOG_READ));

router.get("/categories", asyncHandler(catalogController.listCategories));
router.get("/locations", asyncHandler(catalogController.listLocations));
router.get("/teams", asyncHandler(catalogController.listTeams));
router.get(
  "/services",
  validateQuery(serviceListQuerySchema),
  asyncHandler(catalogController.listServices),
);
router.get(
  "/teams/:teamId/technicians",
  validateUuidParam("teamId"),
  asyncHandler(catalogController.listTeamTechnicians),
);

export default router;
