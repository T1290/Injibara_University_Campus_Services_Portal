import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * A Prisma client usable inside or outside a transaction. Services that must
 * participate in a caller's transaction accept this type.
 */
export type DbClient = PrismaClient | Prisma.TransactionClient;
