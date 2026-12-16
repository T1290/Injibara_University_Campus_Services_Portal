import type { Request, Response } from "express";
import * as workService from "../services/work.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";

function subject(req: Request) {
  return { userId: req.auth!.userId, roles: req.auth!.roles };
}

export async function createWorkUpdate(req: Request, res: Response) {
  const workUpdate = await workService.createWorkUpdate(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { workUpdate }, 201);
}

export async function listWorkUpdates(req: Request, res: Response) {
  const page = Number(req.query.page ?? 1);
  const pageSize = Number(req.query.pageSize ?? 20);
  const data = await workService.listWorkUpdates(subject(req), req.params.requestId, page, pageSize);
  sendSuccess(res, data);
}

export async function createClarification(req: Request, res: Response) {
  const clarification = await workService.requestClarification(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { clarification }, 201);
}

export async function listClarifications(req: Request, res: Response) {
  const clarifications = await workService.listClarifications(subject(req), req.params.requestId);
  sendSuccess(res, { clarifications });
}

export async function respondClarification(req: Request, res: Response) {
  const clarification = await workService.respondToClarification(
    subject(req),
    req.params.clarificationId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { clarification });
}

export async function submitResolution(req: Request, res: Response) {
  const resolution = await workService.submitResolution(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { resolution }, 201);
}

export async function listResolutions(req: Request, res: Response) {
  const resolutions = await workService.listResolutions(subject(req), req.params.requestId);
  sendSuccess(res, { resolutions });
}

export async function approveResolution(req: Request, res: Response) {
  const resolution = await workService.approveResolution(
    subject(req),
    req.params.resolutionId,
    requestMeta(req),
  );
  sendSuccess(res, { resolution });
}

export async function rejectResolution(req: Request, res: Response) {
  const resolution = await workService.rejectResolution(
    subject(req),
    req.params.resolutionId,
    req.body.reason,
    requestMeta(req),
  );
  sendSuccess(res, { resolution });
}

export async function closeRequest(req: Request, res: Response) {
  const request = await workService.closeRequest(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { request });
}

export async function reopenRequest(req: Request, res: Response) {
  const request = await workService.reopenRequest(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { request });
}

export async function workHistory(req: Request, res: Response) {
  const data = await workService.getWorkHistory(subject(req), req.params.requestId);
  sendSuccess(res, data);
}
