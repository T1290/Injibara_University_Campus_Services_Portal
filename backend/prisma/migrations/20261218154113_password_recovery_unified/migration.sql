-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'ADMIN_RESET_LINK_ISSUED';

-- AlterTable
ALTER TABLE "password_reset_tokens" ADD COLUMN     "issued_by_user_id" UUID;

-- CreateIndex
CREATE INDEX "password_reset_tokens_issued_by_user_id_idx" ON "password_reset_tokens"("issued_by_user_id");

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_issued_by_user_id_fkey" FOREIGN KEY ("issued_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
