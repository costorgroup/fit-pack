-- Phase 8 (ADR 015): live route ETAs.
-- AlterTable
ALTER TABLE "delivery_route" ADD COLUMN     "etaUpdatedAt" TIMESTAMPTZ(3),
ADD COLUMN     "liveEtaSource" VARCHAR(80),
ADD COLUMN     "projectedEndAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "delivery_stop" ADD COLUMN     "liveEtaAt" TIMESTAMPTZ(3),
ADD COLUMN     "liveLate" BOOLEAN NOT NULL DEFAULT false;

