import type { NextFunction, Request, Response } from "express";
import * as attachmentService from "../services/attachment.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";

function subject(req: Request) {
  return { userId: req.auth!.userId, roles: req.auth!.roles };
}

/** Runs before multer so unauthorized uploads never reach the disk. */
export async function authorizeUpload(req: Request, _res: Response, next: NextFunction) {
  try {
    await attachmentService.assertCanUpload(subject(req), req.params.requestId);
    next();
  } catch (error) {
    next(error);
  }
}

export async function upload(req: Request, res: Response) {
  const data = await attachmentService.storeUploadedAttachments(
    subject(req),
    req.params.requestId,
    req.files as Express.Multer.File[] | undefined,
    requestMeta(req),
  );
  sendSuccess(res, data, 201);
}

export async function list(req: Request, res: Response) {
  const data = await attachmentService.listRequestAttachments(subject(req), req.params.requestId);
  sendSuccess(res, data);
}

export async function download(req: Request, res: Response) {
  const { attachment, absolutePath } = await attachmentService.getAttachmentForDownload(
    subject(req),
    req.params.requestId,
    req.params.attachmentId,
  );
  res.download(absolutePath, attachment.originalName);
}
