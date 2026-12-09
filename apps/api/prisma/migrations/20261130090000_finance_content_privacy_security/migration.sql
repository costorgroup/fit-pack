-- CreateEnum
CREATE TYPE "RefundMethod" AS ENUM ('ORIGINAL_PAYMENT', 'CASH', 'CREDIT');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "FiscalDocumentType" AS ENUM ('ADVANCE_SALE', 'ADVANCE_REFUND', 'NORMAL_SALE', 'NORMAL_REFUND');

-- CreateEnum
CREATE TYPE "FiscalDocumentStatus" AS ENUM ('PENDING', 'ISSUED', 'FAILED');

-- CreateEnum
CREATE TYPE "CmsKind" AS ENUM ('PAGE', 'LEGAL', 'BLOG');

-- CreateEnum
CREATE TYPE "CmsStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "PrivacyRequestStatus" AS ENUM ('PENDING', 'COMPLETED', 'REJECTED');

-- AlterEnum
ALTER TYPE "OrderPaymentStatus" ADD VALUE 'PARTIALLY_REFUNDED';

-- CreateTable
CREATE TABLE "refund" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "paymentIntentId" UUID,
    "method" "RefundMethod" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "reason" VARCHAR(500) NOT NULL,
    "providerReference" VARCHAR(120),
    "failureReason" VARCHAR(300),
    "requestedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_credit_entry" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "orderId" UUID,
    "refundId" UUID,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_credit_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fiscal_document" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "refundId" UUID,
    "type" "FiscalDocumentType" NOT NULL,
    "status" "FiscalDocumentStatus" NOT NULL DEFAULT 'PENDING',
    "dedupeKey" VARCHAR(120) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "items" JSONB NOT NULL,
    "provider" VARCHAR(60) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" VARCHAR(500),
    "receiptNumber" VARCHAR(80),
    "verificationUrl" VARCHAR(500),
    "issuedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "fiscal_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cms_page" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "kind" "CmsKind" NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "summary" VARCHAR(300),
    "body" TEXT NOT NULL,
    "status" "CmsStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "legalReviewedAt" TIMESTAMPTZ(3),
    "legalReviewer" VARCHAR(160),
    "publishedAt" TIMESTAMPTZ(3),
    "updatedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faq_entry" (
    "id" UUID NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "question" VARCHAR(300) NOT NULL,
    "answer" VARCHAR(3000) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "faq_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "privacy_request" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'PENDING',
    "message" VARCHAR(1000),
    "decisionNote" VARCHAR(500),
    "decidedById" UUID,
    "decidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "privacy_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preference" (
    "userId" UUID NOT NULL,
    "cutoffReminders" BOOLEAN NOT NULL DEFAULT true,
    "deliveryUpdates" BOOLEAN NOT NULL DEFAULT true,
    "marketing" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notification_preference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "user_mfa" (
    "userId" UUID NOT NULL,
    "secretCiphertext" VARCHAR(300) NOT NULL,
    "enabledAt" TIMESTAMPTZ(3),
    "lastUsedStep" INTEGER,
    "recoveryCodeHashes" VARCHAR(128)[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_mfa_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "notification_log" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" VARCHAR(60) NOT NULL,
    "dedupeKey" VARCHAR(160) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "refund_orderId_idx" ON "refund"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "customer_credit_entry_refundId_key" ON "customer_credit_entry"("refundId");

-- CreateIndex
CREATE INDEX "customer_credit_entry_userId_idx" ON "customer_credit_entry"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "fiscal_document_dedupeKey_key" ON "fiscal_document"("dedupeKey");

-- CreateIndex
CREATE INDEX "fiscal_document_status_nextAttemptAt_idx" ON "fiscal_document"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "fiscal_document_orderId_idx" ON "fiscal_document"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "cms_page_slug_key" ON "cms_page"("slug");

-- CreateIndex
CREATE INDEX "cms_page_kind_status_idx" ON "cms_page"("kind", "status");

-- CreateIndex
CREATE INDEX "faq_entry_isPublished_category_sortOrder_idx" ON "faq_entry"("isPublished", "category", "sortOrder");

-- CreateIndex
CREATE INDEX "privacy_request_status_createdAt_idx" ON "privacy_request"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "notification_log_dedupeKey_key" ON "notification_log"("dedupeKey");

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_credit_entry" ADD CONSTRAINT "customer_credit_entry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_credit_entry" ADD CONSTRAINT "customer_credit_entry_refundId_fkey" FOREIGN KEY ("refundId") REFERENCES "refund"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiscal_document" ADD CONSTRAINT "fiscal_document_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiscal_document" ADD CONSTRAINT "fiscal_document_refundId_fkey" FOREIGN KEY ("refundId") REFERENCES "refund"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_request" ADD CONSTRAINT "privacy_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preference" ADD CONSTRAINT "notification_preference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mfa" ADD CONSTRAINT "user_mfa_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Integrity rules (ADR 013)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE "refund"
  ADD CONSTRAINT "refund_amount" CHECK ("amount" > 0),
  ADD CONSTRAINT "refund_completed" CHECK (("status" = 'PENDING') = ("completedAt" IS NULL)),
  ADD CONSTRAINT "refund_provider_needs_intent" CHECK ("method" <> 'ORIGINAL_PAYMENT' OR "paymentIntentId" IS NOT NULL);

ALTER TABLE "customer_credit_entry"
  ADD CONSTRAINT "customer_credit_amount" CHECK ("amount" <> 0);

ALTER TABLE "fiscal_document"
  ADD CONSTRAINT "fiscal_document_amount" CHECK ("amount" > 0 AND "attempts" >= 0),
  ADD CONSTRAINT "fiscal_document_issued" CHECK (("status" = 'ISSUED') = ("receiptNumber" IS NOT NULL AND "issuedAt" IS NOT NULL)),
  ADD CONSTRAINT "fiscal_document_refund_link" CHECK (
    ("type" IN ('ADVANCE_REFUND', 'NORMAL_REFUND')) = ("refundId" IS NOT NULL));

ALTER TABLE "cms_page"
  ADD CONSTRAINT "cms_page_slug" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT "cms_page_published" CHECK ("status" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL);

-- Credit entries are money: append-only, and the balance per customer never goes negative.
CREATE TRIGGER "customer_credit_append_only" BEFORE UPDATE OR DELETE ON "customer_credit_entry"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE FUNCTION "fp_credit_balance_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  balance numeric;
BEGIN
  SELECT COALESCE(SUM("amount"), 0) INTO balance FROM "customer_credit_entry" WHERE "userId" = NEW."userId";
  IF balance < 0 THEN
    RAISE EXCEPTION 'Credit balance of user % would be %.', NEW."userId", balance USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "customer_credit_non_negative" AFTER INSERT ON "customer_credit_entry"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "fp_credit_balance_guard"();

-- An issued fiscal receipt is final (corrections are new documents).
CREATE FUNCTION "fp_fiscal_issued_lock"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status" = 'ISSUED' THEN
    RAISE EXCEPTION 'Fiscal document % is issued and cannot change.', OLD."id" USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "fiscal_document_issued_lock" BEFORE UPDATE OR DELETE ON "fiscal_document"
  FOR EACH ROW EXECUTE FUNCTION "fp_fiscal_issued_lock"();
