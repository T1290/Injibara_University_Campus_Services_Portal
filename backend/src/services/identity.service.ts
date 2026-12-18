import type { RoleCode } from "../constants/roles";
import { formatUserCode, prefixForRole } from "../constants/userCode";
import { userCodeRepository } from "../repositories/userCode.repository";
import type { DbClient } from "../types/database";

/**
 * Reserves the next CampServe ID. The prefix comes from the first assigned
 * role, and the counter is scoped per prefix and calendar year, so an ID is
 * never reused and is independent of the internal UUID.
 */
export async function generateUserCode(
  db: DbClient,
  roles: readonly RoleCode[],
  now: Date = new Date(),
): Promise<string> {
  const primaryRole = roles[0] ?? "STUDENT";
  const prefix = prefixForRole(primaryRole);
  const year = now.getFullYear();
  const sequence = await userCodeRepository.nextSequence(db, prefix, year);
  return formatUserCode(prefix, year, sequence);
}
