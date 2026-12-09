-- Reference data required in every environment (not demo data).
-- Allergens: the 14 groups of EU Regulation 1169/2011, Annex II, which Serbian labelling rules
-- follow. MUST be reconciled with the current Serbian rulebook (Pravilnik o deklarisanju,
-- označavanju i reklamiranju hrane) by a food-safety specialist before launch.
INSERT INTO "allergen" ("id", "code", "label", "description", "regulatoryRef", "sortOrder") VALUES
  (gen_random_uuid(), 'GLUTEN', 'Žitarice koje sadrže gluten', 'Pšenica (spelta, kamut), raž, ječam, ovas i hibridi, i proizvodi od njih.', 'EU 1169/2011 Prilog II, tač. 1 — uskladiti sa važećim pravilnikom RS', 1),
  (gen_random_uuid(), 'CRUSTACEANS', 'Ljuskari', 'Rakovi, škampi, jastozi i proizvodi od njih.', 'EU 1169/2011 Prilog II, tač. 2 — uskladiti sa važećim pravilnikom RS', 2),
  (gen_random_uuid(), 'EGGS', 'Jaja', 'Jaja i proizvodi od jaja.', 'EU 1169/2011 Prilog II, tač. 3 — uskladiti sa važećim pravilnikom RS', 3),
  (gen_random_uuid(), 'FISH', 'Riba', 'Riba i proizvodi od ribe.', 'EU 1169/2011 Prilog II, tač. 4 — uskladiti sa važećim pravilnikom RS', 4),
  (gen_random_uuid(), 'PEANUTS', 'Kikiriki', 'Kikiriki i proizvodi od kikirikija.', 'EU 1169/2011 Prilog II, tač. 5 — uskladiti sa važećim pravilnikom RS', 5),
  (gen_random_uuid(), 'SOYBEANS', 'Soja', 'Soja i proizvodi od soje.', 'EU 1169/2011 Prilog II, tač. 6 — uskladiti sa važećim pravilnikom RS', 6),
  (gen_random_uuid(), 'MILK', 'Mleko', 'Mleko i proizvodi od mleka (uključujući laktozu).', 'EU 1169/2011 Prilog II, tač. 7 — uskladiti sa važećim pravilnikom RS', 7),
  (gen_random_uuid(), 'NUTS', 'Orašasti plodovi', 'Bademi, lešnici, orasi, indijski orah, pekan, brazilski orah, pistaći, makadamija.', 'EU 1169/2011 Prilog II, tač. 8 — uskladiti sa važećim pravilnikom RS', 8),
  (gen_random_uuid(), 'CELERY', 'Celer', 'Celer i proizvodi od celera.', 'EU 1169/2011 Prilog II, tač. 9 — uskladiti sa važećim pravilnikom RS', 9),
  (gen_random_uuid(), 'MUSTARD', 'Slačica', 'Slačica (senf) i proizvodi od nje.', 'EU 1169/2011 Prilog II, tač. 10 — uskladiti sa važećim pravilnikom RS', 10),
  (gen_random_uuid(), 'SESAME', 'Susam', 'Seme susama i proizvodi od njega.', 'EU 1169/2011 Prilog II, tač. 11 — uskladiti sa važećim pravilnikom RS', 11),
  (gen_random_uuid(), 'SULPHITES', 'Sumpor-dioksid i sulfiti', 'U koncentraciji većoj od 10 mg/kg ili 10 mg/l.', 'EU 1169/2011 Prilog II, tač. 12 — uskladiti sa važećim pravilnikom RS', 12),
  (gen_random_uuid(), 'LUPIN', 'Lupina', 'Lupina i proizvodi od nje.', 'EU 1169/2011 Prilog II, tač. 13 — uskladiti sa važećim pravilnikom RS', 13),
  (gen_random_uuid(), 'MOLLUSCS', 'Mekušci', 'Školjke, lignje, hobotnice i proizvodi od njih.', 'EU 1169/2011 Prilog II, tač. 14 — uskladiti sa važećim pravilnikom RS', 14)
ON CONFLICT ("code") DO NOTHING;

-- Nutrition declaration order and rounding guidance (energy whole numbers, salt 2 dp).
INSERT INTO "nutrient_definition" ("code", "label", "unit", "decimals", "sortOrder") VALUES
  ('ENERGY_KJ', 'Energetska vrednost', 'kJ', 0, 1),
  ('ENERGY_KCAL', 'Energetska vrednost', 'kcal', 0, 2),
  ('FAT', 'Masti', 'g', 1, 3),
  ('SATURATED_FAT', 'od kojih zasićene masne kiseline', 'g', 1, 4),
  ('CARBOHYDRATE', 'Ugljeni hidrati', 'g', 1, 5),
  ('SUGARS', 'od kojih šećeri', 'g', 1, 6),
  ('FIBER', 'Vlakna', 'g', 1, 7),
  ('PROTEIN', 'Proteini', 'g', 1, 8),
  ('SALT', 'So', 'g', 2, 9)
ON CONFLICT ("code") DO NOTHING;
