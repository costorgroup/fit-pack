
-- AlterEnum
ALTER TYPE "VerificationPurpose" ADD VALUE 'HOUSEHOLD_INVITE';

-- AlterTable
ALTER TABLE "verification_token" ADD COLUMN     "email" VARCHAR(254);
