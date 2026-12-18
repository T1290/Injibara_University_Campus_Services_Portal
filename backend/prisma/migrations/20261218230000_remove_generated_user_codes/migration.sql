-- DropIndex
DROP INDEX "users_user_code_key";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "user_code";

-- DropTable
DROP TABLE "user_code_sequences";

