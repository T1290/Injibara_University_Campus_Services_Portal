import type { Request, Response } from "express";
import {
  requestPasswordReset,
  resetPasswordWithToken,
  validatePasswordResetToken,
} from "../services/passwordReset.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";

export async function forgot(req: Request, res: Response) {
  const result = await requestPasswordReset({ ...req.body, ...requestMeta(req) });
  sendSuccess(res, result);
}

export async function validateReset(req: Request, res: Response) {
  const result = await validatePasswordResetToken(String(req.query.token ?? ""));
  sendSuccess(res, result);
}

export async function reset(req: Request, res: Response) {
  const result = await resetPasswordWithToken({
    token: req.body.token,
    newPassword: req.body.newPassword,
    ...requestMeta(req),
  });
  sendSuccess(res, result);
}
