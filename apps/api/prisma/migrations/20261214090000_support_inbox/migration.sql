-- ADR 032: support inbox (e-mail to podrska@ and the customer app), answers by e-mail.

-- CreateEnum
CREATE TYPE "SupportThreadStatus" AS ENUM ('OPEN', 'WAITING_CUSTOMER', 'RESOLVED');

-- CreateEnum
CREATE TYPE "SupportChannel" AS ENUM ('EMAIL', 'APP');

-- CreateEnum
CREATE TYPE "SupportMessageKind" AS ENUM ('INBOUND', 'OUTBOUND', 'NOTE');

-- AlterTable
ALTER TABLE "email_outbox" ADD COLUMN     "fromAddress" VARCHAR(254),
ADD COLUMN     "headers" JSONB;

-- CreateTable
CREATE TABLE "support_thread" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "channel" "SupportChannel" NOT NULL,
    "status" "SupportThreadStatus" NOT NULL DEFAULT 'OPEN',
    "subject" VARCHAR(200) NOT NULL,
    "customerUserId" UUID,
    "contactEmail" VARCHAR(254) NOT NULL,
    "contactName" VARCHAR(160),
    "assignedToId" UUID,
    "lastMessageAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unanswered" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "support_thread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_message" (
    "id" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "kind" "SupportMessageKind" NOT NULL,
    "authorUserId" UUID,
    "fromEmail" VARCHAR(254),
    "text" TEXT NOT NULL,
    "fullText" TEXT,
    "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "messageId" VARCHAR(400),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "support_thread_number_key" ON "support_thread"("number");

-- CreateIndex
CREATE INDEX "support_thread_status_lastMessageAt_idx" ON "support_thread"("status", "lastMessageAt");

-- CreateIndex
CREATE INDEX "support_thread_customerUserId_lastMessageAt_idx" ON "support_thread"("customerUserId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "support_thread_contactEmail_idx" ON "support_thread"("contactEmail");

-- CreateIndex
CREATE UNIQUE INDEX "support_message_messageId_key" ON "support_message"("messageId");

-- CreateIndex
CREATE INDEX "support_message_threadId_createdAt_idx" ON "support_message"("threadId", "createdAt");

-- AddForeignKey
ALTER TABLE "support_thread" ADD CONSTRAINT "support_thread_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_thread" ADD CONSTRAINT "support_thread_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "support_thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Threads are referred to as S-1001, S-1002, …
ALTER SEQUENCE "support_thread_number_seq" RESTART WITH 1001;

-- Permission for the inbox, granted to the roles that look after customers. The development
-- seed keeps the mapping in step; production gets it here.
INSERT INTO "permission" ("id", "code", "description", "createdAt")
VALUES (gen_random_uuid(), 'support.inbox', 'Sanduče podrške: čitanje i odgovaranje kupcima', now())
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "role" r, "permission" p
WHERE p."code" = 'support.inbox' AND r."code" IN ('SUPER_ADMIN', 'OPERATIONS_MANAGER', 'SUPPORT')
ON CONFLICT DO NOTHING;
