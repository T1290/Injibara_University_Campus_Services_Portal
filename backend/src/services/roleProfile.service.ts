import type { RoleCode } from "../constants/roles";
import type { DbClient } from "../types/database";

/**
 * Maps each role to its one-to-one profile relation. SYSTEM_ADMIN has no
 * separate profile table (administrative identity lives on User).
 */
export const PROFILE_RELATION_BY_ROLE = {
  STUDENT: "studentProfile",
  INSTRUCTOR: "instructorProfile",
  ADMIN_STAFF: "adminStaffProfile",
  TECHNICIAN: "technicianProfile",
  COORDINATOR: "coordinatorProfile",
  SUPERVISOR: "supervisorProfile",
  MANAGEMENT: "managementProfile",
} as const satisfies Partial<Record<RoleCode, string>>;

const PROFILE_RELATIONS = [
  "studentProfile",
  "instructorProfile",
  "adminStaffProfile",
  "technicianProfile",
  "coordinatorProfile",
  "supervisorProfile",
  "managementProfile",
] as const;

interface ProfileDelegate {
  upsert(args: {
    where: { userId: string };
    update: Record<string, never>;
    create: { userId: string };
  }): Promise<unknown>;
  deleteMany(args: { where: { userId: string } }): Promise<unknown>;
}

/**
 * Keeps role-specific profile rows aligned with a user's active roles:
 * creates the profile for each held role and removes stale ones for roles no
 * longer held. Shared identity and credentials stay on User.
 */
export async function syncRoleProfiles(
  db: DbClient,
  userId: string,
  roleCodes: readonly RoleCode[],
): Promise<void> {
  const wanted = new Set(
    roleCodes
      .map((code) => PROFILE_RELATION_BY_ROLE[code as keyof typeof PROFILE_RELATION_BY_ROLE])
      .filter(Boolean),
  );
  const delegates = db as unknown as Record<string, ProfileDelegate | undefined>;

  for (const relation of PROFILE_RELATIONS) {
    const delegate = delegates[relation];
    if (!delegate) continue;
    if (wanted.has(relation)) {
      await delegate.upsert({ where: { userId }, update: {}, create: { userId } });
    } else {
      await delegate.deleteMany({ where: { userId } });
    }
  }
}
