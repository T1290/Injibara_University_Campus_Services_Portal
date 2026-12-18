import { Router } from "express";
import * as userController from "../controllers/user.controller";
import { authenticate } from "../middleware/authenticate";
import { uploadAvatar } from "../middleware/upload";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { updateProfileSchema, updateSettingsSchema } from "../validators/user.validator";

const router = Router();

router.use(authenticate);

// The authenticated user's own profile: identity always comes from the session.
router.get("/me/profile", asyncHandler(userController.getProfile));
router.patch(
  "/me/profile",
  validateBody(updateProfileSchema),
  asyncHandler(userController.updateProfile),
);
router.get("/me/profile/avatar", asyncHandler(userController.getAvatar));
router.post("/me/profile/avatar", uploadAvatar, asyncHandler(userController.uploadAvatar));
router.delete("/me/profile/avatar", asyncHandler(userController.deleteAvatar));

// The authenticated user's own preferences.
router.get("/me/settings", asyncHandler(userController.getSettings));
router.patch(
  "/me/settings",
  validateBody(updateSettingsSchema),
  asyncHandler(userController.updateSettings),
);

export default router;
