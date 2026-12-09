-- Design refresh 3 (2026-11-25): lime #8CDF25 becomes the default brand accent (buttons use a
-- deepened shade with white text, computed by the theme). Only untouched seeded defaults move.
UPDATE "public_brand_setting"
SET "accentHex" = '#8CDF25', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'default' AND upper("accentHex") IN ('#278A58', '#13874F', '#7CB23A');
