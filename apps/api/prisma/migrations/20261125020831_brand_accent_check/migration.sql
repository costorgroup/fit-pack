-- Invariant not expressible in the Prisma schema: the brand accent must be a #RRGGBB color.
ALTER TABLE "public_brand_setting"
  ADD CONSTRAINT "public_brand_setting_accent_hex_check" CHECK ("accentHex" ~ '^#[0-9A-Fa-f]{6}$');
