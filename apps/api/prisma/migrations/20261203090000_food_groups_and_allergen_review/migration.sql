
-- AlterTable
ALTER TABLE "ingredient" ADD COLUMN     "allergensReviewedAt" TIMESTAMPTZ(3),
ADD COLUMN     "allergensReviewedById" UUID,
ADD COLUMN     "foodGroupId" UUID;

-- CreateTable
CREATE TABLE "food_group" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "illustration" VARCHAR(40),
    "svgMarkup" TEXT,
    "showInOnboarding" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "food_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_group_allergen" (
    "foodGroupId" UUID NOT NULL,
    "allergenId" UUID NOT NULL,
    "relation" "AllergenRelation" NOT NULL,

    CONSTRAINT "food_group_allergen_pkey" PRIMARY KEY ("foodGroupId","allergenId")
);

-- CreateTable
CREATE TABLE "customer_excluded_food_group" (
    "userId" UUID NOT NULL,
    "foodGroupId" UUID NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_excluded_food_group_pkey" PRIMARY KEY ("userId","foodGroupId")
);

-- CreateIndex
CREATE UNIQUE INDEX "food_group_name_key" ON "food_group"("name");

-- CreateIndex
CREATE INDEX "customer_excluded_food_group_foodGroupId_idx" ON "customer_excluded_food_group"("foodGroupId");

-- CreateIndex
CREATE INDEX "ingredient_foodGroupId_idx" ON "ingredient"("foodGroupId");

-- AddForeignKey
ALTER TABLE "ingredient" ADD CONSTRAINT "ingredient_foodGroupId_fkey" FOREIGN KEY ("foodGroupId") REFERENCES "food_group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_group_allergen" ADD CONSTRAINT "food_group_allergen_foodGroupId_fkey" FOREIGN KEY ("foodGroupId") REFERENCES "food_group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_group_allergen" ADD CONSTRAINT "food_group_allergen_allergenId_fkey" FOREIGN KEY ("allergenId") REFERENCES "allergen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_excluded_food_group" ADD CONSTRAINT "customer_excluded_food_group_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_excluded_food_group" ADD CONSTRAINT "customer_excluded_food_group_foodGroupId_fkey" FOREIGN KEY ("foodGroupId") REFERENCES "food_group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Reference data (ADR 017) ───────────────────────────────────────────────
-- Starting food groups with built-in pictures; staff can rename, re-picture or hide them.
INSERT INTO "food_group" ("id", "name", "illustration", "sortOrder", "updatedAt") VALUES
  (gen_random_uuid(), 'Krompir', 'potato', 10, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Crni luk', 'onion', 20, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Beli luk', 'garlic', 30, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Pečurke', 'mushroom', 40, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Paradajz', 'tomato', 50, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Paprika', 'pepper', 60, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Brokoli', 'broccoli', 70, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Karfiol', 'cauliflower', 80, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Šargarepa', 'carrot', 90, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Tikvice', 'zucchini', 100, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Plavi patlidžan', 'eggplant', 110, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Spanać', 'spinach', 120, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Krastavac', 'cucumber', 130, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Kukuruz', 'corn', 140, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Grašak', 'peas', 150, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Mahunarke', 'beans', 160, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Celer', 'celery', 170, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Avokado', 'avocado', 180, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Masline', 'olive', 190, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Sveže bilje', 'herbs', 200, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Ljuto', 'chili', 210, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Đumbir', 'ginger', 220, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Riba', 'fish', 230, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Morski plodovi', 'shrimp', 240, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Piletina', 'drumstick', 250, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Ćuretina', 'roast', 260, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Junetina', 'steak', 270, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Svinjetina', 'bacon', 280, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Jaja', 'egg', 290, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Mleko', 'milk', 300, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Jogurt i kefir', 'yogurt', 310, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Sir', 'cheese', 320, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Orašasti plodovi', 'walnut', 330, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Banana', 'banana', 340, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Limun', 'lemon', 350, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Jabuka', 'apple', 360, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Kokos', 'coconut', 370, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Med', 'honey', 380, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Cimet', 'cinnamon', 390, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Ovsene pahuljice', 'oats', 400, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Kinoa i žitarice', 'grainBowl', 410, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Pirinač', 'rice', 420, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Testenina', 'pasta', 430, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Hleb', 'bread', 440, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;

-- Suggested allergens (pre-fill only; staff confirm every ingredient).
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Celer' AND a."code" = 'CELERY' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Riba' AND a."code" = 'FISH' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Jaja' AND a."code" = 'EGGS' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Mleko' AND a."code" = 'MILK' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Jogurt i kefir' AND a."code" = 'MILK' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Sir' AND a."code" = 'MILK' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Orašasti plodovi' AND a."code" = 'NUTS' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Ovsene pahuljice' AND a."code" = 'GLUTEN' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Testenina' AND a."code" = 'GLUTEN' ON CONFLICT DO NOTHING;
INSERT INTO "food_group_allergen" ("foodGroupId", "allergenId", "relation")
SELECT g."id", a."id", 'CONTAINS' FROM "food_group" g, "allergen" a
WHERE g."name" = 'Hleb' AND a."code" = 'GLUTEN' ON CONFLICT DO NOTHING;

-- Link existing ingredients by name. Patterns stay ASCII; `%` stands in for č/ć/š/ž/đ so they
-- also match in databases that store those letters as several bytes.
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Krompir' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%krompir%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Crni luk' AND i."foodGroupId" IS NULL AND (i."name" ILIKE 'luk' OR i."name" ILIKE 'luk %' OR i."name" ILIKE '%crni luk%' OR i."name" ILIKE '%crveni luk%' OR i."name" ILIKE '%mladi luk%') AND i."name" NOT ILIKE '%beli luk%' AND i."name" NOT ILIKE '%praziluk%';
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Beli luk' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%beli luk%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Pečurke' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%pe%urk%' OR i."name" ILIKE '%ampinjon%' OR i."name" ILIKE '%bukova%' OR i."name" ILIKE '%vrganj%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Paradajz' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%paradajz%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Paprika' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%paprik%') AND i."name" NOT ILIKE '%ljut%' AND i."name" NOT ILIKE '%aleva%' AND i."name" NOT ILIKE '%mleven%';
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Brokoli' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%brokol%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Karfiol' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%karfiol%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Šargarepa' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%argarep%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Tikvice' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%tikvic%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Plavi patlidžan' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%patlid%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Spanać' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%spana%' OR i."name" ILIKE '%blitv%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Krastavac' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%krastav%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Kukuruz' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%kukuruz%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Grašak' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%gra%ak%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Mahunarke' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%pasulj%' OR i."name" ILIKE '%so%iv%' OR i."name" ILIKE '%leblebij%' OR i."name" ILIKE '%boranij%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Celer' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%celer%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Avokado' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%avokad%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Masline' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%maslina%' OR i."name" ILIKE '%masline%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Sveže bilje' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%miro%ij%' OR i."name" ILIKE '%per%un%' OR i."name" ILIKE '%korijand%' OR i."name" ILIKE '%bosiljak%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Ljuto' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%ljut%' OR i."name" ILIKE '%feferon%' OR i."name" ILIKE '%chili%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Đumbir' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%umbir%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Riba' AND i."foodGroupId" IS NULL AND (i."name" ILIKE 'riba%' OR i."name" ILIKE '% riba%' OR i."name" ILIKE '%losos%' OR i."name" ILIKE '%tunjevin%' OR i."name" ILIKE '%osli%' OR i."name" ILIKE '%pastrmk%' OR i."name" ILIKE '%sku%a%' OR i."name" ILIKE '%bakalar%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Morski plodovi' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%kamp%' OR i."name" ILIKE '%kozic%' OR i."name" ILIKE '%lignj%' OR i."name" ILIKE '%dagnj%' OR i."name" ILIKE '%koljk%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Piletina' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%pile%i%' OR i."name" ILIKE '%piletin%' OR i."name" ILIKE 'pile' OR i."name" ILIKE 'pile %');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Ćuretina' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%uretin%' OR i."name" ILIKE '%ure%i %' OR i."name" ILIKE '%ure%i');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Junetina' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%junet%' OR i."name" ILIKE '%juna%' OR i."name" ILIKE '%gove%' OR i."name" ILIKE '%tele%i%' OR i."name" ILIKE '%tele%a%' OR i."name" ILIKE '%teletin%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Svinjetina' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%svinj%' OR i."name" ILIKE '%slanin%' OR i."name" ILIKE '%pr%ut%' OR i."name" ILIKE '%kobasic%' OR i."name" ILIKE '%unka%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Jaja' AND i."foodGroupId" IS NULL AND (i."name" ILIKE 'jaj%' OR i."name" ILIKE '% jaj%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Mleko' AND i."foodGroupId" IS NULL AND (i."name" ILIKE 'mleko%' OR i."name" ILIKE '% mleko%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Jogurt i kefir' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%jogurt%' OR i."name" ILIKE '%kefir%' OR i."name" ILIKE '%pavlak%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Sir' AND i."foodGroupId" IS NULL AND (i."name" ILIKE 'sir' OR i."name" ILIKE 'sir %' OR i."name" ILIKE 'sir,%' OR i."name" ILIKE '% sir' OR i."name" ILIKE '% sir %' OR i."name" ILIKE '%feta%' OR i."name" ILIKE '%mocarel%' OR i."name" ILIKE '%parmezan%' OR i."name" ILIKE '%ka%kavalj%' OR i."name" ILIKE '%gauda%' OR i."name" ILIKE '%rikot%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Orašasti plodovi' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%orah%' OR i."name" ILIKE '%badem%' OR i."name" ILIKE '%le%nik%' OR i."name" ILIKE '%indijsk%' OR i."name" ILIKE '%pista%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Banana' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%banan%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Limun' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%limun%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Jabuka' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%jabuk%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Kokos' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%kokos%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Med' AND i."foodGroupId" IS NULL AND (i."name" ILIKE 'med' OR i."name" ILIKE 'med %');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Cimet' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%cimet%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Ovsene pahuljice' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%ovs%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Kinoa i žitarice' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%kinoa%' OR i."name" ILIKE '%bulgur%' OR i."name" ILIKE '%kus-kus%' OR i."name" ILIKE '%heljd%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Pirinač' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%pirina%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Testenina' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%testenin%' OR i."name" ILIKE '%paget%' OR i."name" ILIKE '%penne%' OR i."name" ILIKE '%makaron%');
UPDATE "ingredient" i SET "foodGroupId" = g."id" FROM "food_group" g
WHERE g."name" = 'Hleb' AND i."foodGroupId" IS NULL AND (i."name" ILIKE '%hleb%' OR i."name" ILIKE '%tortilj%' OR i."name" ILIKE '%lepinj%');

-- Ingredients whose allergen list was saved by staff count as reviewed; the rest stay
-- unreviewed (nobody can tell an empty list from an unchecked one) until confirmed.
UPDATE "ingredient" i SET "allergensReviewedAt" = x."at", "allergensReviewedById" = x."by"
FROM (
  SELECT "ingredientId", MAX("verifiedAt") AS "at", (ARRAY_AGG("verifiedById" ORDER BY "verifiedAt" DESC))[1] AS "by"
  FROM "ingredient_allergen" WHERE "verifiedAt" IS NOT NULL GROUP BY "ingredientId"
) x
WHERE x."ingredientId" = i."id";
