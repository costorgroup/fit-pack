-- DropIndex
DROP INDEX "delivery_scan_packageUnitId_type_key";

-- AlterTable
ALTER TABLE "delivery_scan" ADD COLUMN     "routeId" UUID NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "delivery_scan_packageUnitId_type_routeId_key" ON "delivery_scan"("packageUnitId", "type", "routeId");

-- AddForeignKey
ALTER TABLE "delivery_scan" ADD CONSTRAINT "delivery_scan_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "delivery_route"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

