-- ADR 035: announcements to many people (banner, notification center, e-mail, push).

-- CreateEnum
CREATE TYPE "AnnouncementKind" AS ENUM ('MAINTENANCE', 'PRICE_CHANGE', 'INFO');

-- CreateEnum
CREATE TYPE "AnnouncementAudience" AS ENUM ('ALL_CUSTOMERS', 'CITY_CUSTOMERS', 'ACTIVE_PLAN_CUSTOMERS', 'STAFF');

-- CreateEnum
CREATE TYPE "AnnouncementStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENT', 'CANCELLED');

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "announcementId" UUID;

-- CreateTable
CREATE TABLE "announcement" (
    "id" UUID NOT NULL,
    "kind" "AnnouncementKind" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "audience" "AnnouncementAudience" NOT NULL,
    "cityId" UUID,
    "banner" BOOLEAN NOT NULL DEFAULT false,
    "bannerFrom" TIMESTAMPTZ(3),
    "bannerUntil" TIMESTAMPTZ(3),
    "email" BOOLEAN NOT NULL DEFAULT false,
    "push" BOOLEAN NOT NULL DEFAULT false,
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'DRAFT',
    "sendAt" TIMESTAMPTZ(3),
    "sentAt" TIMESTAMPTZ(3),
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "announcement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "announcement_status_sendAt_idx" ON "announcement"("status", "sendAt");

-- CreateIndex
CREATE INDEX "announcement_banner_bannerFrom_bannerUntil_idx" ON "announcement"("banner", "bannerFrom", "bannerUntil");

-- CreateIndex
CREATE UNIQUE INDEX "notification_announcementId_userId_key" ON "notification"("announcementId", "userId");

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Who may send them: super administrators and operations managers.
INSERT INTO "permission" ("id", "code", "description", "createdAt")
VALUES (gen_random_uuid(), 'announcements.send', 'Obaveštenja za sve korisnike (održavanje, cene, novosti)', now())
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "role" r, "permission" p
WHERE p."code" = 'announcements.send' AND r."code" IN ('SUPER_ADMIN', 'OPERATIONS_MANAGER')
ON CONFLICT DO NOTHING;
