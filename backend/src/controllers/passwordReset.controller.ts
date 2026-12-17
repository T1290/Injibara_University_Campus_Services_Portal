import type { Request, Response } from "express";
import {
  completePasswordReset,
  requestPasswordReset,
  resetPasswordWithToken,
  validatePasswordResetToken,
} from "../services/passwordReset.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";

export async function completeReset(req: Request, res: Response) {
  const result = await completePasswordReset({ ...req.body, ...requestMeta(req) });
  res.status(200).json({ success: true, data: result });
}

export async function requestReset(req: Request, res: Response) {
  const result = await requestPasswordReset({ email: req.body.email, ...requestMeta(req) });
  sendSuccess(res, result);
}

export async function validateReset(req: Request, res: Response) {
  const result = await validatePasswordResetToken(String(req.query.token ?? ""));
  sendSuccess(res, result);
}

export async function confirmReset(req: Request, res: Response) {
  const result = await resetPasswordWithToken({
    token: req.body.token,
    newPassword: req.body.newPassword,
    ...requestMeta(req),
  });
  sendSuccess(res, result);
}
