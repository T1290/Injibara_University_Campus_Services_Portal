import fs from "node:fs";
import path from "node:path";

export interface Account {
  role: string;
  name: string;
  email: string;
  password: string;
}

export const REQUIRED_ROLES = [
  "SYSTEM_ADMIN",
  "STUDENT",
  "INSTRUCTOR",
  "ADMIN_STAFF",
  "COORDINATOR",
  "TECHNICIAN",
  "SUPERVISOR",
  "MANAGEMENT",
] as const;

export const LOCAL_ACCOUNTS_FILE = "e2e-accounts.local.json";

/**
 * Resolves the frontend project directory independently of the terminal's
 * working directory: it works from the frontend folder and from the
 * repository root (where the project lives in ./frontend).
 */
export function resolveFrontendDir(): string {
  const candidates = [process.cwd(), path.join(process.cwd(), "frontend")];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "playwright.config.ts"))) return candidate;
  }
  return process.cwd();
}

export function resolveAccountsFilePath(): string {
  return path.join(resolveFrontendDir(), LOCAL_ACCOUNTS_FILE);
}

function readRawConfiguration(): string | null {
  const fromEnvironment = process.env.E2E_ACCOUNTS;
  if (fromEnvironment && fromEnvironment.trim()) return fromEnvironment;
  const file = resolveAccountsFilePath();
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  return null;
}

/**
 * Loads and validates the E2E accounts. Credentials come only from the
 * environment or the gitignored local file - never from source code.
 * Returns an empty list when nothing is configured (tests then skip safely);
 * throws a clear error when a configuration exists but is invalid.
 */
export function loadAccounts(): Account[] {
  const raw = readRawConfiguration();
  if (!raw) return [];

  let parsed: unknown;
  try {
    // A UTF-8 BOM (written by some Windows editors) is not valid JSON content.
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(
      `E2E account configuration is not valid JSON. Fix E2E_ACCOUNTS or ${LOCAL_ACCOUNTS_FILE}.`,
    );
  }
  if (!Array.isArray(parsed)) {
    throw new Error("E2E account configuration must be a JSON array of { role, name, email, password }.");
  }

  const accounts = parsed.map((entry, index) => {
    if (!entry || typeof entry !== "object") {
      throw new Error(`E2E account #${index + 1} must be an object.`);
    }
    const record = entry as Record<string, unknown>;
    for (const field of ["role", "name", "email", "password"] as const) {
      const value = record[field];
      if (typeof value !== "string" || !value.trim()) {
        throw new Error(`E2E account #${index + 1} is missing the "${field}" field.`);
      }
    }
    return {
      role: record.role as string,
      name: record.name as string,
      email: record.email as string,
      password: record.password as string,
    };
  });

  const duplicateRoles = accounts
    .map((account) => account.role)
    .filter((role, index, all) => all.indexOf(role) !== index);
  if (duplicateRoles.length > 0) {
    throw new Error(`E2E account configuration has duplicate roles: ${[...new Set(duplicateRoles)].join(", ")}.`);
  }

  const missingRoles = REQUIRED_ROLES.filter((role) => !accounts.some((account) => account.role === role));
  if (missingRoles.length > 0) {
    throw new Error(`E2E account configuration is missing roles: ${missingRoles.join(", ")}.`);
  }

  return accounts;
}

export function accountFor(accounts: Account[], role: string): Account {
  const account = accounts.find((item) => item.role === role);
  if (!account) throw new Error(`No configured E2E account for role ${role}`);
  return account;
}

/** Credential-free summary safe for logs. */
export function safeSummary(accounts: Account[]): string {
  return accounts
    .map((account) => `${account.role}: ${account.email.replace(/^(.).*(@.*)$/, "$1***$2")}`)
    .join(", ");
}
