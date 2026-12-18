export const ROLE_ORDER = [
  "SYSTEM_ADMIN",
  "STUDENT",
  "ADMIN_STAFF",
  "TECHNICIAN",
  "COORDINATOR",
  "SUPERVISOR",
  "INSTRUCTOR",
  "MANAGEMENT",
] as const;

export type ManifestRole = (typeof ROLE_ORDER)[number];

// Authoritative initial account distribution (32 accounts).
export const ACCOUNT_MANIFEST: Record<ManifestRole, readonly string[]> = {
  SYSTEM_ADMIN: ["TUT MACHAR"],
  STUDENT: [
    "NARDOS DAGNACHEW",
    "DAWIT TEREFE",
    "SEBELEWORK MULUNEH",
    "FIKIRTE YENEW",
    "HAILEMICHAEL BELAY",
    "ABRHAM SHIMEKA",
    "SHIBABAW KELEB",
    "HAILEYESUS ASCHENK",
    "KIDANEMARIAM GETNET",
    "SEWAREG MULAT",
  ],
  ADMIN_STAFF: [
    "ABEBE ALEMU",
    "DAWIT MELKACHEW",
    "EPHRATA HABTAMU",
    "EYASU FASIKAW",
    "BAYNESEGN ANDARGACHAW",
  ],
  TECHNICIAN: [
    "SAMUEL MEZIGEBU",
    "YARED TILAHUN",
    "FITALEW GEBIYAW",
    "ESAYAS ALEMAYEHU",
    "TIGIST KASSA",
  ],
  COORDINATOR: ["ETSEGENET BIMREW", "SERKALEM ABINEH", "TSEGAYE ABEBE"],
  SUPERVISOR: ["MEQKUANINT GETAHUN", "BETELHEM TEGEGNE", "MUHIDIN ARARSO"],
  INSTRUCTOR: ["ABRHAM ALAYE", "MESERET ABIYE", "ABRHAM DEGU"],
  MANAGEMENT: ["GENET ABEBAW", "GEBREMARIAM WORKINEH"],
};

export const EXPECTED_ROLE_TOTALS: Record<ManifestRole, number> = {
  SYSTEM_ADMIN: 1,
  STUDENT: 10,
  ADMIN_STAFF: 5,
  TECHNICIAN: 5,
  COORDINATOR: 3,
  SUPERVISOR: 3,
  INSTRUCTOR: 3,
  MANAGEMENT: 2,
};

export interface ManifestEntry {
  role: ManifestRole;
  fullName: string;
  index: number;
}

export function flattenManifest(): ManifestEntry[] {
  return ROLE_ORDER.flatMap((role) =>
    ACCOUNT_MANIFEST[role].map((fullName, position) => ({
      role,
      fullName,
      index: position + 1,
    })),
  );
}

/**
 * Validates the manifest before anything touches the database.
 * Throws with every inconsistency found.
 */
export function validateManifest(): ManifestEntry[] {
  const entries = flattenManifest();
  const problems: string[] = [];

  const expectedTotal = Object.values(EXPECTED_ROLE_TOTALS).reduce((a, b) => a + b, 0);
  if (entries.length !== expectedTotal) {
    problems.push(`expected ${expectedTotal} accounts, found ${entries.length}`);
  }

  const names = entries.map((entry) => entry.fullName.trim().toUpperCase());
  const duplicateNames = names.filter((name, index) => names.indexOf(name) !== index);
  if (duplicateNames.length > 0) {
    problems.push(`duplicate names: ${[...new Set(duplicateNames)].join(", ")}`);
  }

  for (const role of ROLE_ORDER) {
    const count = entries.filter((entry) => entry.role === role).length;
    if (count !== EXPECTED_ROLE_TOTALS[role]) {
      problems.push(`${role}: expected ${EXPECTED_ROLE_TOTALS[role]}, found ${count}`);
    }
  }

  if (ACCOUNT_MANIFEST.SYSTEM_ADMIN.length !== 1) {
    problems.push("exactly one SYSTEM_ADMIN must be defined");
  }

  if (problems.length > 0) {
    throw new Error(`[manifest] Invalid account manifest:\n- ${problems.join("\n- ")}`);
  }

  return entries;
}
