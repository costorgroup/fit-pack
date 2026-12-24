-- Two price groups of diets (ADR 040): diets with dearer ingredients cost more.
CREATE TYPE "PriceGroup" AS ENUM ('STANDARD', 'PLUS');
ALTER TABLE "diet_program" ADD COLUMN "priceGroup" "PriceGroup" NOT NULL DEFAULT 'STANDARD';
UPDATE "diet_program" SET "priceGroup" = 'PLUS' WHERE "code" IN ('PROTEIN', 'FISH', 'KETO');
ALTER TABLE "package_price" ADD COLUMN "priceGroup" "PriceGroup" NOT NULL DEFAULT 'STANDARD';
DROP INDEX "package_price_combo_key";
CREATE UNIQUE INDEX "package_price_combo_key" ON "package_price"("priceBookId", "packageTemplateId", "durationId", "portionTier", "deliveryMode", "daysPerWeek", "priceGroup");
