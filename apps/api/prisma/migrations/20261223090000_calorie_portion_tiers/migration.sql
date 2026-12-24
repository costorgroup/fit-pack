-- ADR 038: calorie levels are portion sizes. Alone in its migration: new enum values cannot be
-- used in the transaction that adds them.
ALTER TYPE "PortionTier" ADD VALUE IF NOT EXISTS 'KCAL_1300';
ALTER TYPE "PortionTier" ADD VALUE IF NOT EXISTS 'KCAL_1600';
ALTER TYPE "PortionTier" ADD VALUE IF NOT EXISTS 'KCAL_2000';
ALTER TYPE "PortionTier" ADD VALUE IF NOT EXISTS 'KCAL_2600';
ALTER TYPE "PortionTier" ADD VALUE IF NOT EXISTS 'KCAL_3000';
