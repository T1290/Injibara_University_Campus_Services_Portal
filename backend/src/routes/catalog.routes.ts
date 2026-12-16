import { Router } from "express";
import * as catalogController from "../controllers/catalog.controller";
import { PERMISSIONS } from "../constants/permissions";
import { authenticate } from "../middleware/authenticate";
import { authorizePermission } from "../middleware/authorizePermission";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.use(authenticate, authorizePermission(PERMISSIONS.CATALOG_READ));

router.get("/categories", asyncHandler(catalogController.listCategories));
router.get("/locations", asyncHandler(catalogController.listLocations));
router.get("/teams", asyncHandler(catalogController.listTeams));
router.get(
  "/teams/:teamId/technicians",
  validateUuidParam("teamId"),
  asyncHandler(catalogController.listTeamTechnicians),
);

export default router;
