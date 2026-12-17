import { catalogRepository } from "../repositories/catalog.repository";
import { ApiError } from "../utils/apiError";

export async function listCategories() {
  const categories = await catalogRepository.listActiveCategories();
  return { categories };
}

export async function listLocations() {
  const locations = await catalogRepository.listActiveLocations();
  return { locations };
}

export async function listTeams() {
  const teams = await catalogRepository.listActiveTeams();
  return { teams };
}

export async function listServices(categoryId?: string) {
  const services = await catalogRepository.listActiveServices(categoryId);
  return { services };
}

export async function listTeamTechnicians(teamId: string) {
  const team = await catalogRepository.findActiveTeamById(teamId);
  if (!team) {
    throw new ApiError(404, "SERVICE_TEAM_NOT_FOUND", "Service team was not found");
  }

  const technicians = await catalogRepository.listTeamTechnicians(teamId);
  return { technicians };
}
