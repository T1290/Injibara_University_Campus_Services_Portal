import type { Request, Response } from "express";
import * as requestService from "../services/request.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";
import type { ListRequestsQuery } from "../validators/request.validator";

function subject(req: Request) {
  return { userId: req.auth!.userId, roles: req.auth!.roles };
}

export async function create(req: Request, res: Response) {
  const request = await requestService.createRequest(subject(req), req.body, requestMeta(req));
  sendSuccess(res, { request }, 201);
}

export async function list(req: Request, res: Response) {
  const data = await requestService.listRequests(
    subject(req),
    req.query as unknown as ListRequestsQuery,
  );
  sendSuccess(res, data);
}

export async function detail(req: Request, res: Response) {
  const request = await requestService.getRequestById(subject(req), req.params.requestId);
  sendSuccess(res, { request });
}

export async function update(req: Request, res: Response) {
  const request = await requestService.updateRequest(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { request });
}

export async function cancel(req: Request, res: Response) {
  const request = await requestService.cancelRequest(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { request });
}

export async function history(req: Request, res: Response) {
  const history = await requestService.getRequestHistory(subject(req), req.params.requestId);
  sendSuccess(res, { history });
}
