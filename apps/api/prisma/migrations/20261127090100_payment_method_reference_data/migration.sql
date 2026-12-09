-- Payment methods exist in every environment, all disabled: administrators enable them once a
-- provider contract (or, outside production, the development adapter) is in place.
INSERT INTO "payment_method_config" ("method", "isEnabled", "displayOrder", "label", "description", "provider", "cityIds", "maxConsumptionDays", "maxAmount", "updatedAt") VALUES
  ('CARD', false, 10, 'Platna kartica', 'Plaćanje karticom na zaštićenoj stranici banke.', 'development', '{}', NULL, NULL, now()),
  ('IPS', false, 20, 'IPS QR plaćanje', 'Instant plaćanje iz mobilnog bankarstva (IPS).', 'development', '{}', NULL, NULL, now()),
  ('COD', false, 30, 'Gotovina pri dostavi', 'Plaćate dostavljaču pri prvoj dostavi.', 'development', '{}', 5, 15000.00, now()),
  ('BANK_TRANSFER', false, 40, 'Uplata na račun', 'Nije dostupno.', 'development', '{}', NULL, NULL, now())
ON CONFLICT ("method") DO NOTHING;
