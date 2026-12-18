import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";

export const userWithRolesInclude = {
  roles: {
    where: { isActive: true },
    include: { role: true },
  },
} satisfies Prisma.UserInclude;

export type UserWithRoles = Prisma.UserGetPayload<{ include: typeof userWithRolesInclude }>;

export const userRepository = {
  findByEmailWithRoles(email: string): Promise<UserWithRoles | null> {
    return prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: userWithRolesInclude,
    });
  },

  findByIdWithRoles(id: string): Promise<UserWithRoles | null> {
    return prisma.user.findUnique({
      where: { id },
      include: userWithRolesInclude,
    });
  },

  findByUniversityIdWithRoles(universityId: string): Promise<UserWithRoles | null> {
    return prisma.user.findUnique({
      where: { universityId: universityId.trim() },
      include: userWithRolesInclude,
    });
  },

  findByUserCodeWithRoles(userCode: string): Promise<UserWithRoles | null> {
    return prisma.user.findUnique({
      where: { userCode: userCode.trim().toUpperCase() },
      include: userWithRolesInclude,
    });
  },

  findById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  },
};
