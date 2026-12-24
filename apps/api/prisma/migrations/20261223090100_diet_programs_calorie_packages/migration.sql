-- ADR 038: six diet programs with planned macronutrients, a full-day package and partial
-- packages (two of breakfast/lunch/dinner and a snack), sold by calorie level.

CREATE TYPE "PackageKind" AS ENUM ('FULL_DAY', 'PARTIAL');

ALTER TABLE "diet_program"
  ADD COLUMN "proteinPercent" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN "carbsPercent" INTEGER NOT NULL DEFAULT 45,
  ADD COLUMN "fatPercent" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "isStrict" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "diet_program_macros" CHECK (
    "proteinPercent" >= 0 AND "carbsPercent" >= 0 AND "fatPercent" >= 0
    AND "proteinPercent" + "carbsPercent" + "fatPercent" = 100
  );
ALTER TABLE "package_template" ADD COLUMN "kind" "PackageKind" NOT NULL DEFAULT 'FULL_DAY';

INSERT INTO "diet_program" ("id", "code", "name", "description", "proteinPercent", "carbsPercent",
  "fatPercent", "isStrict", "sortOrder", "isActive", "updatedAt")
VALUES
  (gen_random_uuid(), 'BALANCED', 'Raznovrsno', 'Izbalansirani obroci sa mesom, ribom, mlečnim proizvodima i povrćem.', 25, 45, 30, FALSE, 10, TRUE, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'PROTEIN', 'Visokoproteinsko', 'Više proteina u svakom danu, za mišiće i duži osećaj sitosti.', 35, 35, 30, FALSE, 20, TRUE, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'FISH', 'Riblje', 'Riba i morski plodovi, bez mesa.', 30, 40, 30, TRUE, 30, TRUE, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'VEGAN', 'Vegansko', 'Samo namirnice biljnog porekla.', 20, 50, 30, TRUE, 40, TRUE, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'VEGETARIAN', 'Vegetarijansko', 'Bez mesa i ribe, sa mlečnim proizvodima i jajima.', 20, 50, 30, TRUE, 50, TRUE, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'KETO', 'Keto', 'Vrlo malo ugljenih hidrata, više masti i proteina.', 25, 5, 70, TRUE, 60, TRUE, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name", "description" = EXCLUDED."description",
  "proteinPercent" = EXCLUDED."proteinPercent", "carbsPercent" = EXCLUDED."carbsPercent",
  "fatPercent" = EXCLUDED."fatPercent", "isStrict" = EXCLUDED."isStrict",
  "sortOrder" = EXCLUDED."sortOrder", "isActive" = TRUE, "updatedAt" = CURRENT_TIMESTAMP;

-- Packages on offer. The earlier ones stay for existing quotes, orders and subscriptions.
INSERT INTO "package_template" ("id", "code", "name", "description", "status", "kind", "displayRank", "updatedAt")
VALUES
  (gen_random_uuid(), 'COMPLETE', 'Celodnevni paket', 'Doručak, ručak, večera i dve užine za ceo dan.', 'ACTIVE', 'FULL_DAY', 10, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'PART_BL', 'Doručak i ručak + užina', 'Parcijalni paket: dva obroka i jedna užina dnevno.', 'ACTIVE', 'PARTIAL', 20, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'PART_BD', 'Doručak i večera + užina', 'Parcijalni paket: dva obroka i jedna užina dnevno.', 'ACTIVE', 'PARTIAL', 30, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'PART_LD', 'Ručak i večera + užina', 'Parcijalni paket: dva obroka i jedna užina dnevno.', 'ACTIVE', 'PARTIAL', 40, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name", "description" = EXCLUDED."description", "status" = EXCLUDED."status",
  "kind" = EXCLUDED."kind", "displayRank" = EXCLUDED."displayRank", "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "package_slot" ("id", "packageTemplateId", "mealSlotId", "quantity")
SELECT gen_random_uuid(), p."id", m."id", 1
  FROM (VALUES
    ('COMPLETE', 'BREAKFAST'), ('COMPLETE', 'SNACK_1'), ('COMPLETE', 'LUNCH'),
    ('COMPLETE', 'SNACK_2'), ('COMPLETE', 'DINNER'),
    ('PART_BL', 'BREAKFAST'), ('PART_BL', 'SNACK_1'), ('PART_BL', 'LUNCH'),
    ('PART_BD', 'BREAKFAST'), ('PART_BD', 'SNACK_1'), ('PART_BD', 'DINNER'),
    ('PART_LD', 'LUNCH'), ('PART_LD', 'SNACK_1'), ('PART_LD', 'DINNER')
  ) AS x(pkg, slot)
  JOIN "package_template" p ON p."code" = x.pkg
  JOIN "meal_slot" m ON m."code" = x.slot
ON CONFLICT ("packageTemplateId", "mealSlotId") DO NOTHING;
UPDATE "package_template" SET "status" = 'ARCHIVED', "updatedAt" = CURRENT_TIMESTAMP
 WHERE "code" IN ('LUNCH', 'DUO', 'TRIO');

UPDATE "plan_duration" SET "label" = 'Test dan' WHERE "code" = 'TRIAL1';

-- Unfinished setups continue from the first choice that changed: the program if it is no longer
-- offered, otherwise the package. Finished ones without a paid order choose the package again.
UPDATE "customer_profile" c SET "onboardingState" = 'PREFERENCES', "updatedAt" = CURRENT_TIMESTAMP
  FROM "onboarding_answer" a JOIN "diet_program" d ON d."id"::text = a."answer"->>'programId'
 WHERE a."userId" = c."userId" AND a."step" = 'PREFERENCES' AND NOT d."isActive"
   AND c."onboardingState" IN ('ALLERGEN_SAFETY', 'MEAL_PREFERENCES', 'DELIVERY_MODE', 'DELIVERY_WINDOW', 'PACKAGE_SELECTION', 'REVIEW');
UPDATE "customer_profile" SET "onboardingState" = 'MEAL_PREFERENCES', "updatedAt" = CURRENT_TIMESTAMP
 WHERE "onboardingState" IN ('DELIVERY_MODE', 'DELIVERY_WINDOW', 'PACKAGE_SELECTION', 'REVIEW');
UPDATE "customer_profile" c SET "onboardingState" = 'MEAL_PREFERENCES', "updatedAt" = CURRENT_TIMESTAMP
 WHERE c."onboardingState" = 'COMPLETE'
   AND NOT EXISTS (SELECT 1 FROM "order" o WHERE o."userId" = c."userId");
