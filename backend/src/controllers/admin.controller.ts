import type { Request, Response } from "express";
import * as adminService from "../services/admin.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";
import type {
  AdminUserListQuery,
  AuditLogListQuery,
} from "../validators/admin.validator";
import type { ListRequestsQuery } from "../validators/request.validator";

function subject(req: Request) {
  return { userId: req.auth!.userId, roles: req.auth!.roles };
}

export async function overview(req: Request, res: Response) {
  const data = await adminService.getOverview();
  sendSuccess(res, data);
}

export async function roles(req: Request, res: Response) {
  const roles = await adminService.listRoles();
  sendSuccess(res, { roles });
}

export async function listUsers(req: Request, res: Response) {
  const data = await adminService.listUsers(req.query as unknown as AdminUserListQuery);
  sendSuccess(res, data);
}

export async function getUser(req: Request, res: Response) {
  const data = await adminService.getUserDetail(req.params.userId);
  sendSuccess(res, data);
}

export async function createUser(req: Request, res: Response) {
  const user = await adminService.createUser(subject(req), req.body, requestMeta(req));
  sendSuccess(res, { user }, 201);
}

export async function updateUser(req: Request, res: Response) {
  const user = await adminService.updateUser(
    subject(req),
    req.params.userId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { user });
}

export async function updateUserStatus(req: Request, res: Response) {
  const user = await adminService.updateUserStatus(
    subject(req),
    req.params.userId,
    req.body.status,
    requestMeta(req),
  );
  sendSuccess(res, { user });
}

export async function updateUserRoles(req: Request, res: Response) {
  const user = await adminService.updateUserRoles(
    subject(req),
    req.params.userId,
    req.body.roleCodes,
    requestMeta(req),
  );
  sendSuccess(res, { user });
}

export async function listAuditLogs(req: Request, res: Response) {
  const data = await adminService.listAuditLogs(req.query as unknown as AuditLogListQuery);
  sendSuccess(res, data);
}

export async function listCategories(_req: Request, res: Response) {
  const data = await adminService.listCategories();
  sendSuccess(res, data);
}

export async function createCategory(req: Request, res: Response) {
  const data = await adminService.createCategory(subject(req), req.body, requestMeta(req));
  sendSuccess(res, data, 201);
}

export async function updateCategory(req: Request, res: Response) {
  const data = await adminService.updateCategory(
    subject(req),
    req.params.categoryId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}

export async function listServices(_req: Request, res: Response) {
  const data = await adminService.listServices();
  sendSuccess(res, data);
}

export async function createService(req: Request, res: Response) {
  const data = await adminService.createService(subject(req), req.body, requestMeta(req));
  sendSuccess(res, data, 201);
}

export async function updateService(req: Request, res: Response) {
  const data = await adminService.updateService(
    subject(req),
    req.params.serviceId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}

export async function listLocations(_req: Request, res: Response) {
  const data = await adminService.listLocations();
  sendSuccess(res, data);
}

export async function createLocation(req: Request, res: Response) {
  const data = await adminService.createLocation(subject(req), req.body, requestMeta(req));
  sendSuccess(res, data, 201);
}

export async function updateLocation(req: Request, res: Response) {
  const data = await adminService.updateLocation(
    subject(req),
    req.params.locationId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}

export async function listTeams(_req: Request, res: Response) {
  const data = await adminService.listTeams();
  sendSuccess(res, data);
}

export async function createTeam(req: Request, res: Response) {
  const data = await adminService.createTeam(subject(req), req.body, requestMeta(req));
  sendSuccess(res, data, 201);
}

export async function updateTeam(req: Request, res: Response) {
  const data = await adminService.updateTeam(
    subject(req),
    req.params.teamId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}

export async function updateTeamMembers(req: Request, res: Response) {
  const data = await adminService.updateTeamMembers(
    subject(req),
    req.params.teamId,
    req.body.technicianIds,
    requestMeta(req),
  );
  sendSuccess(res, data);
}

export async function getTeamMembers(req: Request, res: Response) {
  const data = await adminService.getTeamMembers(req.params.teamId);
  sendSuccess(res, data);
}

export async function listRequests(req: Request, res: Response) {
  const data = await adminService.listAdminRequests(
    subject(req),
    req.query as unknown as ListRequestsQuery,
  );
  sendSuccess(res, data);
}

export async function getRequest(req: Request, res: Response) {
  const data = await adminService.getAdminRequest(subject(req), req.params.requestId);
  sendSuccess(res, data);
}

export async function listNotices(req: Request, res: Response) {
  sendSuccess(res, await adminService.listNotices(req.query as never));
}

export async function getNotice(req: Request, res: Response) {
  sendSuccess(res, await adminService.getNotice(req.params.noticeId));
}

export async function createNotice(req: Request, res: Response) {
  sendSuccess(res, await adminService.createNotice(subject(req), req.body, requestMeta(req)), 201);
}

export async function updateNotice(req: Request, res: Response) {
  sendSuccess(
    res,
    await adminService.updateNotice(subject(req), req.params.noticeId, req.body, requestMeta(req)),
  );
}

export async function publishNotice(req: Request, res: Response) {
  sendSuccess(
    res,
    await adminService.publishNotice(
      subject(req),
      req.params.noticeId,
      req.body.isPublished,
      requestMeta(req),
    ),
  );
}

export async function listActiveNotices(_req: Request, res: Response) {
  sendSuccess(res, await adminService.listActiveNotices());
}
