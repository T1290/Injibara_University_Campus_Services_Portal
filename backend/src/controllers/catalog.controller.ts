import type { Request, Response } from "express";
import * as catalogService from "../services/catalog.service";
import { sendSuccess } from "../utils/response";

export async function listCategories(_req: Request, res: Response) {
  const data = await catalogService.listCategories();
  sendSuccess(res, data);
}

export async function listLocations(_req: Request, res: Response) {
  const data = await catalogService.listLocations();
  sendSuccess(res, data);
}

export async function listTeams(_req: Request, res: Response) {
  const data = await catalogService.listTeams();
  sendSuccess(res, data);
}

export async function listServices(req: Request, res: Response) {
  const { categoryId } = req.query as { categoryId?: string };
  const data = await catalogService.listServices(categoryId);
  sendSuccess(res, data);
}

export async function listTeamTechnicians(req: Request, res: Response) {
  const data = await catalogService.listTeamTechnicians(req.params.teamId);
  sendSuccess(res, data);
}
