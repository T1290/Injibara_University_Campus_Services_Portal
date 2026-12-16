import bcrypt from "bcrypt";
import { env } from "../config/env";

export function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, env.bcryptSaltRounds);
}

export function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

// Used to keep failed-login timing closer to a real hash comparison when the email is unknown.
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "inu-campserve-dummy-password",
  env.bcryptSaltRounds,
);
