-- Rebrand (2026-12-17): emerald #01A07E replaces lime #8CDF25 as the default brand accent (the
-- logo is now mint + emerald on deep green). Only untouched seeded defaults move; custom
-- accents are kept.
UPDATE "public_brand_setting"
SET "accentHex" = '#01A07E', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'default' AND upper("accentHex") IN ('#8CDF25', '#00A07E', '#278A58', '#13874F', '#7CB23A');
