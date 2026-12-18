import type { Request, Response } from "express";
import * as authService from "../services/auth.service";
import { requestMeta } from "../utils/requestMeta";

export async function login(req: Request, res: Response) {
  const result = await authService.login({ ...req.body, ...requestMeta(req) });
  res.status(200).json({ success: true, data: result });
}

export async function logout(req: Request, res: Response) {
  const result = await authService.logout(req.auth!.userId, requestMeta(req));
  res.status(200).json({ success: true, data: result });
}

export async function me(req: Request, res: Response) {
  const user = await authService.getCurrentUser(req.auth!.userId);
  res.status(200).json({ success: true, data: { user } });
}

export async function changePassword(req: Request, res: Response) {
  const result = await authService.changePassword(req.auth!.userId, {
    ...req.body,
    ...requestMeta(req),
  });
  res.status(200).json({ success: true, data: result });
}

export async function changeFirstLoginPassword(req: Request, res: Response) {
  const result = await authService.changeFirstLoginPassword(req.auth!.userId, {
    ...req.body,
    ...requestMeta(req),
  });
  res.status(200).json({ success: true, data: result });
}
