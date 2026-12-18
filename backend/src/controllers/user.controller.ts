import type { Request, Response } from "express";
import * as userProfileService from "../services/userProfile.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";

export async function getProfile(req: Request, res: Response) {
  const data = await userProfileService.getMyProfile(req.auth!.userId);
  sendSuccess(res, data);
}

export async function updateProfile(req: Request, res: Response) {
  const data = await userProfileService.updateMyProfile(
    req.auth!.userId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}

export async function uploadAvatar(req: Request, res: Response) {
  const data = await userProfileService.setMyAvatar(
    req.auth!.userId,
    req.file,
    requestMeta(req),
  );
  sendSuccess(res, data, 201);
}

export async function deleteAvatar(req: Request, res: Response) {
  const data = await userProfileService.removeMyAvatar(req.auth!.userId, requestMeta(req));
  sendSuccess(res, data);
}

export async function getAvatar(req: Request, res: Response) {
  const { absolutePath, mimeType } = await userProfileService.getMyAvatarFile(req.auth!.userId);
  res.type(mimeType);
  res.sendFile(absolutePath);
}

export async function getSettings(req: Request, res: Response) {
  const data = await userProfileService.getMySettings(req.auth!.userId);
  sendSuccess(res, data);
}

export async function updateSettings(req: Request, res: Response) {
  const data = await userProfileService.updateMySettings(
    req.auth!.userId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}
