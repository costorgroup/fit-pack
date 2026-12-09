-- ADR 023: ingredient categories as data, ingredient pictures (food groups removed),
-- supplier contacts, per-offer edible yield, soft deletes for referenced history.

-- ── Ingredient categories ────────────────────────────────────────────────────
CREATE TABLE "ingredient_category" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ingredient_category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ingredient_category_name_key" ON "ingredient_category"("name");

-- The former enum values become rows (temporary legacy code column for the mapping).
ALTER TABLE "ingredient_category" ADD COLUMN "legacyCode" TEXT;
INSERT INTO "ingredient_category" ("id", "name", "sortOrder", "updatedAt", "legacyCode") VALUES
  (gen_random_uuid(), 'Meso i riba', 10, CURRENT_TIMESTAMP, 'MEAT_FISH'),
  (gen_random_uuid(), 'Mleko i jaja', 20, CURRENT_TIMESTAMP, 'DAIRY_EGGS'),
  (gen_random_uuid(), 'Žitarice', 30, CURRENT_TIMESTAMP, 'GRAINS'),
  (gen_random_uuid(), 'Mahunarke', 40, CURRENT_TIMESTAMP, 'LEGUMES'),
  (gen_random_uuid(), 'Povrće', 50, CURRENT_TIMESTAMP, 'VEGETABLES'),
  (gen_random_uuid(), 'Voće', 60, CURRENT_TIMESTAMP, 'FRUIT'),
  (gen_random_uuid(), 'Orašasti plodovi i semenke', 70, CURRENT_TIMESTAMP, 'NUTS_SEEDS'),
  (gen_random_uuid(), 'Ulja i masti', 80, CURRENT_TIMESTAMP, 'OILS_FATS'),
  (gen_random_uuid(), 'Začini i dodaci', 90, CURRENT_TIMESTAMP, 'SPICES_CONDIMENTS'),
  (gen_random_uuid(), 'Pekarski proizvodi', 100, CURRENT_TIMESTAMP, 'BAKERY'),
  (gen_random_uuid(), 'Ostalo', 110, CURRENT_TIMESTAMP, 'OTHER');

ALTER TABLE "ingredient" ADD COLUMN "categoryId" UUID;
UPDATE "ingredient" i SET "categoryId" = c."id"
  FROM "ingredient_category" c WHERE c."legacyCode" = i."category"::text;
ALTER TABLE "ingredient" ALTER COLUMN "categoryId" SET NOT NULL;
ALTER TABLE "ingredient" DROP COLUMN "category";
DROP TYPE "IngredientCategory";
ALTER TABLE "ingredient_category" DROP COLUMN "legacyCode";
CREATE INDEX "ingredient_categoryId_idx" ON "ingredient"("categoryId");
ALTER TABLE "ingredient" ADD CONSTRAINT "ingredient_categoryId_fkey" FOREIGN KEY ("categoryId")
  REFERENCES "ingredient_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ── Ingredient pictures and onboarding tiles (food groups go away) ───────────
ALTER TABLE "ingredient"
  ADD COLUMN "illustration" VARCHAR(40),
  ADD COLUMN "svgMarkup" TEXT,
  ADD COLUMN "showInOnboarding" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "onboardingSortOrder" INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN "deletedAt" TIMESTAMPTZ(3);

-- Every ingredient takes its group's picture and position.
UPDATE "ingredient" i
   SET "illustration" = g."illustration", "svgMarkup" = g."svgMarkup",
       "onboardingSortOrder" = g."sortOrder"
  FROM "food_group" g WHERE i."foodGroupId" = g."id";

-- One tile per shown group: its first active ingredient by name.
UPDATE "ingredient" i SET "showInOnboarding" = true
  FROM (
    SELECT DISTINCT ON (x."foodGroupId") x."id"
      FROM "ingredient" x JOIN "food_group" g ON g."id" = x."foodGroupId"
     WHERE g."isActive" AND g."showInOnboarding" AND x."isActive"
     ORDER BY x."foodGroupId", x."name"
  ) t
 WHERE i."id" = t."id";

-- A group exclusion meant "every ingredient of the group": keep exactly that.
INSERT INTO "customer_excluded_ingredient" ("userId", "ingredientId", "reason", "recordedAt")
SELECT e."userId", i."id", 'DISLIKE', e."recordedAt"
  FROM "customer_excluded_food_group" e
  JOIN "ingredient" i ON i."foodGroupId" = e."foodGroupId"
ON CONFLICT DO NOTHING;

ALTER TABLE "ingredient" DROP CONSTRAINT "ingredient_foodGroupId_fkey";
DROP INDEX "ingredient_foodGroupId_idx";
ALTER TABLE "ingredient" DROP COLUMN "foodGroupId";
DROP TABLE "customer_excluded_food_group";
DROP TABLE "food_group_allergen";
DROP TABLE "food_group";

-- ── Suppliers: company data and several contacts ─────────────────────────────
CREATE TABLE "supplier_contact" (
    "id" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "role" VARCHAR(80),
    "email" VARCHAR(254),
    "phone" VARCHAR(32),
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "supplier_contact_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "supplier_contact_supplierId_idx" ON "supplier_contact"("supplierId");
CREATE UNIQUE INDEX "supplier_contact_one_primary" ON "supplier_contact"("supplierId") WHERE "isPrimary";
ALTER TABLE "supplier_contact" ADD CONSTRAINT "supplier_contact_supplierId_fkey" FOREIGN KEY ("supplierId")
  REFERENCES "supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "supplier_contact" ("id", "supplierId", "name", "email", "phone", "isPrimary", "updatedAt")
SELECT gen_random_uuid(), s."id", COALESCE(NULLIF(btrim(s."contactName"), ''), 'Kontakt'),
       s."email", s."phone", true, CURRENT_TIMESTAMP
  FROM "supplier" s
 WHERE s."contactName" IS NOT NULL OR s."email" IS NOT NULL OR s."phone" IS NOT NULL;

ALTER TABLE "supplier"
  DROP COLUMN "contactName",
  DROP COLUMN "email",
  DROP COLUMN "phone",
  ADD COLUMN "registrationNumber" VARCHAR(20),
  ADD COLUMN "address" VARCHAR(300),
  ADD COLUMN "website" VARCHAR(200),
  ADD COLUMN "bankAccount" VARCHAR(40),
  ADD COLUMN "deletedAt" TIMESTAMPTZ(3);

-- ── Supplier offers: own edible yield, soft delete ───────────────────────────
ALTER TABLE "supplier_ingredient"
  ADD COLUMN "edibleYield" DECIMAL(8,4),
  ADD COLUMN "deletedAt" TIMESTAMPTZ(3);
ALTER TABLE "supplier_ingredient" ADD CONSTRAINT "supplier_ingredient_yield_range"
  CHECK ("edibleYield" IS NULL OR ("edibleYield" > 0 AND "edibleYield" <= 1));
-- A deleted offer is never active or preferred.
ALTER TABLE "supplier_ingredient" ADD CONSTRAINT "supplier_ingredient_deleted_inactive"
  CHECK ("deletedAt" IS NULL OR (NOT "isActive" AND NOT "isPreferred"));
