-- Contact channels of the public site and messages from its contact form (ADR 045).
ALTER TYPE "SupportChannel" ADD VALUE 'WEB';

ALTER TABLE "public_brand_setting"
  ADD COLUMN "viberPhone" VARCHAR(32),
  ADD COLUMN "whatsappPhone" VARCHAR(32),
  ADD COLUMN "instagramUrl" VARCHAR(2048),
  ADD COLUMN "facebookUrl" VARCHAR(2048),
  ADD COLUMN "tiktokUrl" VARCHAR(2048);
