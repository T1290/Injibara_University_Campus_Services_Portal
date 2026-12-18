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
  firstLoginPasswordSchema,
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
  keyPrefix: "auth:reset-password",
});

const forgotLimiter = rateLimit({
  windowMs: env.authRateLimitWindowMs,
  max: env.authRateLimitMax,
  keyPrefix: "auth:forgot-password",
});

router.post("/login", loginLimiter, validateBody(loginSchema), asyncHandler(authController.login));

// Mandatory first-login password replacement (session with a temporary credential).
router.post(
  "/first-login/change-password",
  authenticate,
  validateBody(firstLoginPasswordSchema),
  asyncHandler(authController.changeFirstLoginPassword),
);

// Self-service recovery: request a link, validate it, redeem it.
router.post(
  "/forgot-password",
  forgotLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(passwordResetController.forgot),
);
router.get(
  "/reset-password/validate",
  validateQuery(resetTokenQuerySchema),
  asyncHandler(passwordResetController.validateReset),
);
router.post(
  "/reset-password",
  resetLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(passwordResetController.reset),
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
