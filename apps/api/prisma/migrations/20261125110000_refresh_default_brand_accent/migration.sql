-- Design refresh (2026-11-25): move the untouched seeded default accent to the new brand green.
-- Only rows still holding the old default change; an accent chosen by a brand admin is kept.
UPDATE "public_brand_setting"
SET "accentHex" = '#13874F', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'default' AND upper("accentHex") = '#278A58';
