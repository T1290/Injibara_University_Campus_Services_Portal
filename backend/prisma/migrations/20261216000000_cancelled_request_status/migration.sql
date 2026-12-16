-- AlterEnum
-- Adds a dedicated request cancellation state and its audit action.
-- Additive only: existing values and rows are preserved. This migration is
-- NOT applied automatically and must be reviewed before deployment.
ALTER TYPE "RequestStatus" ADD VALUE 'CANCELLED';

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'REQUEST_CANCELLED';
