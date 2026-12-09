-- CreateTable
CREATE TABLE "public_brand_setting" (
    "id" UUID NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "companyName" VARCHAR(120) NOT NULL,
    "accentHex" CHAR(7) NOT NULL,
    "logoLightUrl" VARCHAR(2048),
    "logoDarkUrl" VARCHAR(2048),
    "supportEmail" VARCHAR(254),
    "supportPhone" VARCHAR(32),
    "appStoreUrl" VARCHAR(2048),
    "playStoreUrl" VARCHAR(2048),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "public_brand_setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "public_brand_setting_key_key" ON "public_brand_setting"("key");
