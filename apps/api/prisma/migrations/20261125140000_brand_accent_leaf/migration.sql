-- Design refresh 2 (2026-11-25): leaf green #7CB23A becomes the default brand accent.
-- Only untouched seeded defaults move; an accent chosen by a brand admin is kept.
UPDATE "public_brand_setting"
SET "accentHex" = '#7CB23A', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'default' AND upper("accentHex") IN ('#278A58', '#13874F');
