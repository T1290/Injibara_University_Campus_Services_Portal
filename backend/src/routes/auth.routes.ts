import { Router } from "express";
import * as authController from "../controllers/auth.controller";
import * as passwordResetController from "../controllers/passwordReset.controller";
import { authenticate } from "../middleware/authenticate";
import { rateLimit } from "../middleware/rateLimit";
import { validateBody, validateQuery } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { env } from "../config/env";
import {
  changePasswordSchema,
  completePasswordResetSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  resetTokenQuerySchema,
} from "../validators/auth.validator";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: env.authRateLimitWindowMs,
  max: env.authRateLimitMax,
  keyPrefix: "auth:login",
});

const resetLimiter = rateLimit({
  windowMs: env.authRateLimitWindowMs,
  max: 10,
  keyPrefix: "auth:reset-complete",
});

const forgotLimiter = rateLimit({
  windowMs: env.authRateLimitWindowMs,
  max: env.authRateLimitMax,
  keyPrefix: "auth:forgot-password",
});

router.post("/login", loginLimiter, validateBody(loginSchema), asyncHandler(authController.login));

// Email-based reset link flow (primary user experience).
router.post(
  "/password-reset/request",
  forgotLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(passwordResetController.requestReset),
);
router.get(
  "/password-reset/validate",
  validateQuery(resetTokenQuerySchema),
  asyncHandler(passwordResetController.validateReset),
);
router.post(
  "/password-reset/confirm",
  resetLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(passwordResetController.confirmReset),
);

// Administratively issued one-time code flow (kept as a break-glass path).
router.post(
  "/password-reset/complete",
  resetLimiter,
  validateBody(completePasswordResetSchema),
  asyncHandler(passwordResetController.completeReset),
);

router.get("/me", authenticate, asyncHandler(authController.me));
router.post("/logout", authenticate, asyncHandler(authController.logout));
router.post(
  "/change-password",
  authenticate,
  validateBody(changePasswordSchema),
  asyncHandler(authController.changePassword),
);

export default router;
