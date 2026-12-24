-- Streets and house numbers of a city, for address suggestions while typing (ADR 047).
CREATE TABLE "city_street" (
  "id" UUID NOT NULL,
  "cityId" UUID NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "searchKey" VARCHAR(255) NOT NULL,
  "district" VARCHAR(120),
  "lat" DECIMAL(9,6) NOT NULL,
  "lng" DECIMAL(9,6) NOT NULL,
  CONSTRAINT "city_street_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "city_street_cityId_idx" ON "city_street"("cityId");
ALTER TABLE "city_street" ADD CONSTRAINT "city_street_cityId_fkey"
  FOREIGN KEY ("cityId") REFERENCES "city"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "city_house_number" (
  "id" UUID NOT NULL,
  "streetId" UUID NOT NULL,
  "number" VARCHAR(20) NOT NULL,
  "sortNumber" INTEGER NOT NULL,
  "lat" DECIMAL(9,6) NOT NULL,
  "lng" DECIMAL(9,6) NOT NULL,
  CONSTRAINT "city_house_number_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "city_house_number_streetId_number_key" ON "city_house_number"("streetId", "number");
ALTER TABLE "city_house_number" ADD CONSTRAINT "city_house_number_streetId_fkey"
  FOREIGN KEY ("streetId") REFERENCES "city_street"("id") ON DELETE CASCADE ON UPDATE CASCADE;
