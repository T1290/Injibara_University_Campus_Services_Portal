import "dotenv/config";
import { AuditAction, PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

/**
 * Applies the university's official initial credentials.
 *
 * Initial password = "<Official University ID>#".
 * Only the bcrypt hash is stored. Accounts not listed here keep their current
 * credential until their official ID is supplied.
 */
const OFFICIAL_UNIVERSITY_IDS: Record<string, string> = {
  "ABEBE ALEMU": "INU1700116",
  "HAILEYESUS ASCHENK": "INU1700608",
  "DAWIT MELKACHEW": "INU1700413",
  "EPHRATA HABTAMU": "INU1700473",
  "EYASU FASIKAW": "INU1601158",
  "BAYNESEGN ANDARGACHAW": "INU1700308",
  "KIDANEMARIAM GETNET": "INU1700658",
  "SAMUEL MEZIGEBU": "INU1700851",
  "GEBREMARIAM WORKINEH": "INU1700543",
  "SEWAREG MULAT": "INU1700876",
  "ETSEGENET BIMREW": "INU1700492",
  "NARDOS DAGNACHEW": "INU1700804",
  "YARED TILAHUN": "INU1701035",
  "SERKALEM ABINEH": "INU1700874",
  "TSEGAYE ABEBE": "INU1700978",
  "MEQKUANINT GETAHUN": "INU1700730",
  "FITALEW GEBIYAW": "INU1700533",
  "TIGIST KASSA": "INU1700947",
  "ESAYAS ALEMAYEHU": "INU1700483",
  "BETELHEM TEGEGNE": "INU1700336",
  "ABRHAM ALAYE": "INU1700154",
  "MESERET ABIYE": "INU1700746",
  "ABRHAM DEGU": "INU1700156",
  // The official list spells this person "ABRAHAM SHIMEKA"; the account is "ABRHAM SHIMEKA".
  "ABRHAM SHIMEKA": "INU1700147",
  "MUHIDIN ARARSO": "INU1700781",
  "GENET ABEBAW": "INU1700557",
  "SHIBABAW KELEB": "INU1700881",
  "TUT MACHAR": "INU1700985",
  "HAILEMICHAEL BELAY": "INU1700606",
  "DAWIT TEREFE": "INU1701873",
  "SEBELEWORK MULUNEH": "INU1700853",
  "FIKIRTE YENEW": "INU1700525",
};

const UNIVERSITY_ID_PATTERN = /^INU\d{7}$/;

const prisma = new PrismaClient();

async function main() {
  let updated = 0;
  const skipped: string[] = [];

  for (const [fullName, universityId] of Object.entries(OFFICIAL_UNIVERSITY_IDS)) {
    if (!UNIVERSITY_ID_PATTERN.test(universityId)) {
      throw new Error(`[credentials] Invalid official university ID for ${fullName}`);
    }

    const user = await prisma.user.findFirst({
      where: { fullName, archivedAt: null },
      select: { id: true, email: true, universityId: true },
    });
    if (!user) {
      skipped.push(`${fullName} (account not found)`);
      continue;
    }

    const conflict = await prisma.user.findFirst({
      where: { universityId, id: { not: user.id } },
      select: { id: true },
    });
    if (conflict) {
      skipped.push(`${fullName} (university ID already assigned to another account)`);
      continue;
    }

    const initialPassword = `${universityId}#`;
    const passwordHash = await bcrypt.hash(initialPassword, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          universityId,
          passwordHash,
          // Initial password never expires and no forced change is applied.
          mustChangePassword: false,
          temporaryPasswordExpiresAt: null,
          // Invalidates any existing session for this account.
          tokenVersion: { increment: 1 },
        },
      });
      await tx.auditLog.create({
        data: {
          targetUserId: user.id,
          action: AuditAction.TEMPORARY_PASSWORD_GENERATED,
          entityType: "User",
          entityId: user.id,
          description: "Initial credential set from the official university ID",
          newValues: { mustChangePassword: false },
        },
      });
    });

    updated += 1;
    console.log(`[credentials] Updated ${fullName} (${user.email})`);
  }

  for (const entry of skipped) console.warn(`[credentials] Skipped ${entry}`);
  console.log(
    `[credentials] Applied ${updated}/${Object.keys(OFFICIAL_UNIVERSITY_IDS).length} known official IDs. ` +
      `Accounts outside this list keep their current credential until their official ID is supplied.`,
  );
}

main()
  .catch((error) => {
    console.error("[credentials] Failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
