import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { ROLE_CODES } from "../constants/roles";

const categorySelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  sortOrder: true,
} satisfies Prisma.ServiceCategorySelect;

const locationSelect = {
  id: true,
  name: true,
  building: true,
  block: true,
  description: true,
} satisfies Prisma.CampusLocationSelect;

const teamSelect = {
  id: true,
  name: true,
  description: true,
  categoryId: true,
  category: { select: { id: true, code: true, name: true } },
} satisfies Prisma.ServiceTeamSelect;

const serviceSelect = {
  id: true,
  name: true,
  description: true,
  categoryId: true,
  sortOrder: true,
  category: { select: { id: true, code: true, name: true } },
} satisfies Prisma.ServiceSelect;

const technicianSelect = {
  id: true,
  fullName: true,
  email: true,
  universityId: true,
  department: true,
} satisfies Prisma.UserSelect;

export type CatalogCategory = Prisma.ServiceCategoryGetPayload<{ select: typeof categorySelect }>;
export type CatalogLocation = Prisma.CampusLocationGetPayload<{ select: typeof locationSelect }>;
export type CatalogTeam = Prisma.ServiceTeamGetPayload<{ select: typeof teamSelect }>;
export type CatalogService = Prisma.ServiceGetPayload<{ select: typeof serviceSelect }>;
export type CatalogTechnician = Prisma.UserGetPayload<{ select: typeof technicianSelect }>;

export const catalogRepository = {
  listActiveCategories(): Promise<CatalogCategory[]> {
    return prisma.serviceCategory.findMany({
      where: { isActive: true },
      select: categorySelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  },

  listActiveLocations(): Promise<CatalogLocation[]> {
    return prisma.campusLocation.findMany({
      where: { isActive: true },
      select: locationSelect,
      orderBy: { name: "asc" },
    });
  },

  listActiveTeams(): Promise<CatalogTeam[]> {
    return prisma.serviceTeam.findMany({
      where: { isActive: true },
      select: teamSelect,
      orderBy: { name: "asc" },
    });
  },

  findActiveTeamById(teamId: string): Promise<CatalogTeam | null> {
    return prisma.serviceTeam.findFirst({
      where: { id: teamId, isActive: true },
      select: teamSelect,
    });
  },

  listActiveServices(categoryId?: string): Promise<CatalogService[]> {
    return prisma.service.findMany({
      where: { isActive: true, ...(categoryId ? { categoryId } : {}) },
      select: serviceSelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  },

  findServiceById(serviceId: string) {
    return prisma.service.findUnique({
      where: { id: serviceId },
      select: { id: true, categoryId: true, name: true, isActive: true },
    });
  },

  findCategoryById(categoryId: string) {
    return prisma.serviceCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, code: true, name: true, isActive: true },
    });
  },

  findLocationById(locationId: string) {
    return prisma.campusLocation.findUnique({
      where: { id: locationId },
      select: { id: true, name: true, isActive: true },
    });
  },

  listTeamTechnicians(teamId: string): Promise<CatalogTechnician[]> {
    return prisma.user.findMany({
      where: {
        status: "ACTIVE",
        roles: {
          some: {
            isActive: true,
            role: { code: ROLE_CODES.TECHNICIAN },
          },
        },
        teamMemberships: {
          some: {
            serviceTeamId: teamId,
            isActive: true,
          },
        },
      },
      select: technicianSelect,
      orderBy: { fullName: "asc" },
    });
  },
};
