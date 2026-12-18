import type { DbClient } from "../types/database";

export const userCodeRepository = {
  /**
   * Atomically reserves the next sequence number for a prefix/year using a
   * PostgreSQL upsert (`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`).
   * Concurrent account creations therefore receive distinct numbers.
   */
  async nextSequence(db: DbClient, prefix: string, year: number): Promise<number> {
    const row = await db.userCodeSequence.upsert({
      where: { prefix_year: { prefix, year } },
      update: { value: { increment: 1 } },
      create: { prefix, year, value: 1 },
      select: { value: true },
    });
    return row.value;
  },
};
