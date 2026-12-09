-- Meal slots (spec §7.4) are reference data in every environment. Labels and order can be
-- changed by administrators later; codes are stable.
INSERT INTO "meal_slot" ("id", "code", "label", "mealCategory", "sortOrder") VALUES
  (gen_random_uuid(), 'BREAKFAST', 'Doručak', 'BREAKFAST', 10),
  (gen_random_uuid(), 'SNACK_1', 'Užina 1', 'SNACK', 20),
  (gen_random_uuid(), 'LUNCH', 'Ručak', 'LUNCH', 30),
  (gen_random_uuid(), 'SNACK_2', 'Užina 2', 'SNACK', 40),
  (gen_random_uuid(), 'DINNER', 'Večera', 'DINNER', 50)
ON CONFLICT ("code") DO NOTHING;
