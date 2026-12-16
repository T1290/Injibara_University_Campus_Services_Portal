import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../src/repositories/catalog.repository", () => ({
  catalogRepository: {
    listActiveCategories: vi.fn(),
    listActiveLocations: vi.fn(),
    listActiveTeams: vi.fn(),
    findActiveTeamById: vi.fn(),
    listTeamTechnicians: vi.fn(),
  },
}));

import { createApp } from "../../src/app";
import { catalogRepository } from "../../src/repositories/catalog.repository";
import {
  listCategories,
  listLocations,
  listTeamTechnicians,
  listTeams,
} from "../../src/services/catalog.service";
import { ApiError } from "../../src/utils/apiError";

const mocked = vi.mocked(catalogRepository);
const teamId = "11111111-1111-1111-1111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("catalog service", () => {
  it("returns active categories", async () => {
    const categories = [{ id: "c1", code: "WATER", name: "Water Supply" }];
    mocked.listActiveCategories.mockResolvedValue(categories as never);

    await expect(listCategories()).resolves.toEqual({ categories });
  });

  it("returns active locations", async () => {
    const locations = [{ id: "l1", name: "Science Block A" }];
    mocked.listActiveLocations.mockResolvedValue(locations as never);

    await expect(listLocations()).resolves.toEqual({ locations });
  });

  it("returns active teams", async () => {
    const teams = [{ id: "t1", name: "Water Services" }];
    mocked.listActiveTeams.mockResolvedValue(teams as never);

    await expect(listTeams()).resolves.toEqual({ teams });
  });

  it("rejects technicians for an unknown or inactive team", async () => {
    mocked.findActiveTeamById.mockResolvedValue(null);

    await expect(listTeamTechnicians(teamId)).rejects.toMatchObject({
      statusCode: 404,
      code: "SERVICE_TEAM_NOT_FOUND",
    });
    expect(mocked.listTeamTechnicians).not.toHaveBeenCalled();
  });

  it("returns technicians for an active team", async () => {
    const technicians = [{ id: "u1", fullName: "Tech One" }];
    mocked.findActiveTeamById.mockResolvedValue({ id: teamId } as never);
    mocked.listTeamTechnicians.mockResolvedValue(technicians as never);

    await expect(listTeamTechnicians(teamId)).resolves.toEqual({ technicians });
    expect(mocked.listTeamTechnicians).toHaveBeenCalledWith(teamId);
  });

  it("propagates repository failures", async () => {
    mocked.listActiveCategories.mockRejectedValue(new ApiError(500, "DATABASE_ERROR", "boom"));

    await expect(listCategories()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("catalog route protection", () => {
  it("requires authentication before touching the database", async () => {
    const response = await request(createApp()).get("/api/v1/catalog/categories");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { code: "UNAUTHENTICATED", message: "Authentication is required" },
    });
    expect(mocked.listActiveCategories).not.toHaveBeenCalled();
  });
});
