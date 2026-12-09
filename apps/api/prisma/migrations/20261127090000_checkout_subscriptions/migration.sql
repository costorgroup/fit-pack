-- Order numbers (FP-000001) come from a sequence used by the order.number default.
CREATE SEQUENCE "order_number_seq" START 1;

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'IPS', 'COD', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderPaymentStatus" AS ENUM ('UNPAID', 'PENDING', 'PAID', 'FAILED', 'COD_PENDING', 'COD_COLLECTED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentIntentStatus" AS ENUM ('CREATED', 'PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('CAPTURE', 'REFUND', 'COD_COLLECTION', 'CREDIT', 'FEE');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ConsumptionDayStatus" AS ENUM ('SCHEDULED', 'LOCKED', 'SKIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MealSelectionStatus" AS ENUM ('PENDING_MENU', 'SELECTED', 'ACTION_REQUIRED', 'SAFETY_REVIEW');

-- CreateEnum
CREATE TYPE "SelectionSource" AS ENUM ('CUSTOMER', 'DEFAULT', 'STAFF');

-- CreateEnum
CREATE TYPE "EntitlementEntryType" AS ENUM ('PURCHASE', 'RESERVE', 'RELEASE', 'CONSUME', 'ADJUST');

-- CreateEnum
CREATE TYPE "ChangeRequestCategory" AS ENUM ('MEAL_SELECTION', 'SKIP_DAY', 'DELIVERY_WINDOW', 'ADDRESS', 'SAFETY_REVIEW', 'OTHER');

-- CreateEnum
CREATE TYPE "ChangeRequestStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CutoffOperation" AS ENUM ('MEAL_SELECTION', 'SKIP_DAY', 'DELIVERY_WINDOW_CHANGE', 'ADDRESS_CHANGE');

-- CreateEnum
CREATE TYPE "WindowReservationStatus" AS ENUM ('HELD', 'CONFIRMED');

-- CreateTable
CREATE TABLE "payment_method_config" (
    "method" "PaymentMethod" NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "cityIds" UUID[],
    "maxConsumptionDays" INTEGER,
    "maxAmount" DECIMAL(14,2),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedById" UUID,

    CONSTRAINT "payment_method_config_pkey" PRIMARY KEY ("method")
);

-- CreateTable
CREATE TABLE "order" (
    "id" UUID NOT NULL,
    "number" VARCHAR(20) NOT NULL DEFAULT 'FP-' || lpad(nextval('order_number_seq')::text, 6, '0'),
    "userId" UUID NOT NULL,
    "quoteId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(100) NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "paymentStatus" "OrderPaymentStatus" NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "packageAmount" DECIMAL(14,2) NOT NULL,
    "deliverySurcharge" DECIMAL(14,2) NOT NULL,
    "discountAmount" DECIMAL(14,2) NOT NULL,
    "totalAmount" DECIMAL(14,2) NOT NULL,
    "netAmount" DECIMAL(14,2) NOT NULL,
    "vatAmount" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,
    "addressSnapshot" JSONB NOT NULL,
    "termsVersion" VARCHAR(32) NOT NULL,
    "termsAcceptedAt" TIMESTAMPTZ(3) NOT NULL,
    "codAcceptedAt" TIMESTAMPTZ(3),
    "promotionId" UUID,
    "expiresAt" TIMESTAMPTZ(3),
    "confirmedAt" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_line" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "order_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_event" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "type" VARCHAR(60) NOT NULL,
    "data" JSONB,
    "actorUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_intent" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "status" "PaymentIntentStatus" NOT NULL,
    "providerReference" VARCHAR(120),
    "redirectUrl" VARCHAR(2048),
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "paidAt" TIMESTAMPTZ(3),
    "failureReason" VARCHAR(300),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_intent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_event" (
    "id" UUID NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "providerEventId" VARCHAR(120) NOT NULL,
    "paymentIntentId" UUID,
    "type" VARCHAR(60) NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMPTZ(3),
    "result" VARCHAR(120),

    CONSTRAINT "payment_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_ledger_entry" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "paymentIntentId" UUID,
    "type" "LedgerEntryType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "note" VARCHAR(300),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_redemption" (
    "id" UUID NOT NULL,
    "promotionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "discountAmount" DECIMAL(14,2) NOT NULL,
    "releasedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_redemption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "packageTemplateId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "addressId" UUID NOT NULL,
    "deliveryZoneId" UUID NOT NULL,
    "programId" UUID,
    "portionTier" "PortionTier" NOT NULL,
    "deliveryMode" "DeliveryMode" NOT NULL,
    "daysPerWeek" INTEGER NOT NULL,
    "windows" JSONB NOT NULL,
    "slots" JSONB NOT NULL,
    "purchasedDays" INTEGER NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "startDate" DATE NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "activatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entitlement_entry" (
    "id" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "type" "EntitlementEntryType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "consumptionDayId" UUID,
    "reason" VARCHAR(300),
    "actorUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entitlement_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consumption_day" (
    "id" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "localDate" DATE NOT NULL,
    "status" "ConsumptionDayStatus" NOT NULL,
    "selectionCutoffAt" TIMESTAMPTZ(3) NOT NULL,
    "skipCutoffAt" TIMESTAMPTZ(3) NOT NULL,
    "windowCutoffAt" TIMESTAMPTZ(3) NOT NULL,
    "cutoffPolicyVersion" VARCHAR(200) NOT NULL,
    "lockedAt" TIMESTAMPTZ(3),
    "skippedAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "consumption_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_selection" (
    "id" UUID NOT NULL,
    "consumptionDayId" UUID NOT NULL,
    "mealSlotId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "portionTier" "PortionTier" NOT NULL,
    "menuOptionId" UUID,
    "recipeVersionId" UUID,
    "status" "MealSelectionStatus" NOT NULL,
    "source" "SelectionSource" NOT NULL,
    "reason" VARCHAR(500),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "meal_selection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "change_request" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "consumptionDayId" UUID,
    "category" "ChangeRequestCategory" NOT NULL,
    "status" "ChangeRequestStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "payload" JSONB NOT NULL,
    "message" VARCHAR(1000),
    "decisionReason" VARCHAR(500),
    "decidedById" UUID,
    "decidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "change_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cutoff_policy" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "operation" "CutoffOperation" NOT NULL,
    "deliveryMode" "DeliveryMode",
    "leadDays" INTEGER NOT NULL,
    "localMinute" INTEGER NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "cutoff_policy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kitchen_closure" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "localDate" DATE NOT NULL,
    "reason" VARCHAR(200) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "kitchen_closure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "window_reservation" (
    "id" UUID NOT NULL,
    "windowTemplateId" UUID NOT NULL,
    "deliveryDate" DATE NOT NULL,
    "orderId" UUID NOT NULL,
    "subscriptionId" UUID,
    "status" "WindowReservationStatus" NOT NULL,
    "expiresAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "window_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "order_number_key" ON "order"("number");

-- CreateIndex
CREATE UNIQUE INDEX "order_quoteId_key" ON "order"("quoteId");

-- CreateIndex
CREATE INDEX "order_status_expiresAt_idx" ON "order"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "order_userId_createdAt_idx" ON "order"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "order_userId_idempotencyKey_key" ON "order"("userId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "order_line_orderId_sortOrder_key" ON "order_line"("orderId", "sortOrder");

-- CreateIndex
CREATE INDEX "order_event_orderId_createdAt_idx" ON "order_event"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_intent_orderId_idx" ON "payment_intent"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_intent_provider_providerReference_key" ON "payment_intent"("provider", "providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_event_provider_providerEventId_key" ON "payment_event"("provider", "providerEventId");

-- CreateIndex
CREATE INDEX "financial_ledger_entry_orderId_idx" ON "financial_ledger_entry"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_redemption_orderId_key" ON "promotion_redemption"("orderId");

-- CreateIndex
CREATE INDEX "promotion_redemption_promotionId_releasedAt_idx" ON "promotion_redemption"("promotionId", "releasedAt");

-- CreateIndex
CREATE INDEX "promotion_redemption_userId_promotionId_idx" ON "promotion_redemption"("userId", "promotionId");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_orderId_key" ON "subscription"("orderId");

-- CreateIndex
CREATE INDEX "subscription_userId_status_idx" ON "subscription"("userId", "status");

-- CreateIndex
CREATE INDEX "entitlement_entry_subscriptionId_idx" ON "entitlement_entry"("subscriptionId");

-- CreateIndex
CREATE INDEX "consumption_day_status_selectionCutoffAt_idx" ON "consumption_day"("status", "selectionCutoffAt");

-- CreateIndex
CREATE INDEX "consumption_day_kitchenId_localDate_idx" ON "consumption_day"("kitchenId", "localDate");

-- CreateIndex
CREATE INDEX "consumption_day_userId_localDate_idx" ON "consumption_day"("userId", "localDate");

-- CreateIndex
CREATE UNIQUE INDEX "consumption_day_subscriptionId_localDate_key" ON "consumption_day"("subscriptionId", "localDate");

-- CreateIndex
CREATE INDEX "meal_selection_status_idx" ON "meal_selection"("status");

-- CreateIndex
CREATE INDEX "meal_selection_menuOptionId_idx" ON "meal_selection"("menuOptionId");

-- CreateIndex
CREATE UNIQUE INDEX "meal_selection_consumptionDayId_mealSlotId_key" ON "meal_selection"("consumptionDayId", "mealSlotId");

-- CreateIndex
CREATE INDEX "change_request_status_createdAt_idx" ON "change_request"("status", "createdAt");

-- CreateIndex
CREATE INDEX "change_request_userId_createdAt_idx" ON "change_request"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "cutoff_policy_kitchenId_operation_effectiveFrom_idx" ON "cutoff_policy"("kitchenId", "operation", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "kitchen_closure_kitchenId_localDate_key" ON "kitchen_closure"("kitchenId", "localDate");

-- CreateIndex
CREATE INDEX "window_reservation_windowTemplateId_deliveryDate_idx" ON "window_reservation"("windowTemplateId", "deliveryDate");

-- CreateIndex
CREATE UNIQUE INDEX "window_reservation_orderId_windowTemplateId_deliveryDate_key" ON "window_reservation"("orderId", "windowTemplateId", "deliveryDate");

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quote"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_intent" ADD CONSTRAINT "payment_intent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_event" ADD CONSTRAINT "payment_event_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "payment_intent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_ledger_entry" ADD CONSTRAINT "financial_ledger_entry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_ledger_entry" ADD CONSTRAINT "financial_ledger_entry_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "payment_intent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_redemption" ADD CONSTRAINT "promotion_redemption_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_redemption" ADD CONSTRAINT "promotion_redemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_redemption" ADD CONSTRAINT "promotion_redemption_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_packageTemplateId_fkey" FOREIGN KEY ("packageTemplateId") REFERENCES "package_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlement_entry" ADD CONSTRAINT "entitlement_entry_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlement_entry" ADD CONSTRAINT "entitlement_entry_consumptionDayId_fkey" FOREIGN KEY ("consumptionDayId") REFERENCES "consumption_day"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumption_day" ADD CONSTRAINT "consumption_day_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumption_day" ADD CONSTRAINT "consumption_day_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumption_day" ADD CONSTRAINT "consumption_day_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_selection" ADD CONSTRAINT "meal_selection_consumptionDayId_fkey" FOREIGN KEY ("consumptionDayId") REFERENCES "consumption_day"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_selection" ADD CONSTRAINT "meal_selection_mealSlotId_fkey" FOREIGN KEY ("mealSlotId") REFERENCES "meal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_selection" ADD CONSTRAINT "meal_selection_menuOptionId_fkey" FOREIGN KEY ("menuOptionId") REFERENCES "menu_option"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_selection" ADD CONSTRAINT "meal_selection_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_request" ADD CONSTRAINT "change_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_request" ADD CONSTRAINT "change_request_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_request" ADD CONSTRAINT "change_request_consumptionDayId_fkey" FOREIGN KEY ("consumptionDayId") REFERENCES "consumption_day"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cutoff_policy" ADD CONSTRAINT "cutoff_policy_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kitchen_closure" ADD CONSTRAINT "kitchen_closure_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "window_reservation" ADD CONSTRAINT "window_reservation_windowTemplateId_fkey" FOREIGN KEY ("windowTemplateId") REFERENCES "delivery_window_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "window_reservation" ADD CONSTRAINT "window_reservation_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "window_reservation" ADD CONSTRAINT "window_reservation_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Integrity rules (ADR 010)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE "payment_method_config"
  ADD CONSTRAINT "payment_method_limits" CHECK (
    ("maxConsumptionDays" IS NULL OR "maxConsumptionDays" > 0) AND ("maxAmount" IS NULL OR "maxAmount" > 0));

ALTER TABLE "order"
  ADD CONSTRAINT "order_amounts" CHECK (
    "packageAmount" > 0 AND "deliverySurcharge" >= 0 AND "discountAmount" >= 0 AND
    "totalAmount" >= 0 AND "netAmount" >= 0 AND "vatAmount" >= 0 AND "netAmount" + "vatAmount" = "totalAmount"),
  ADD CONSTRAINT "order_rsd" CHECK ("currency" = 'RSD'),
  -- A confirmed order is paid, or cash on delivery that the customer explicitly accepted.
  ADD CONSTRAINT "order_confirmed_payment" CHECK (
    "status" <> 'CONFIRMED' OR "paymentStatus" IN ('PAID', 'COD_PENDING', 'COD_COLLECTED', 'REFUNDED')),
  ADD CONSTRAINT "order_cod_accepted" CHECK (
    "paymentStatus" NOT IN ('COD_PENDING', 'COD_COLLECTED') OR ("paymentMethod" = 'COD' AND "codAcceptedAt" IS NOT NULL));

ALTER TABLE "payment_intent"
  ADD CONSTRAINT "payment_intent_amount" CHECK ("amount" > 0 AND "currency" = 'RSD'),
  ADD CONSTRAINT "payment_intent_online" CHECK ("method" IN ('CARD', 'IPS', 'BANK_TRANSFER'));
-- At most one open payment attempt per order.
CREATE UNIQUE INDEX "payment_intent_one_open" ON "payment_intent" ("orderId")
  WHERE "status" IN ('CREATED', 'PENDING', 'AUTHORIZED');

ALTER TABLE "promotion_redemption"
  ADD CONSTRAINT "promotion_redemption_amount" CHECK ("discountAmount" > 0);

ALTER TABLE "subscription"
  ADD CONSTRAINT "subscription_days" CHECK ("purchasedDays" > 0 AND "daysPerWeek" IN (5, 6, 7));

ALTER TABLE "entitlement_entry"
  ADD CONSTRAINT "entitlement_quantity_by_type" CHECK (
    ("type" = 'PURCHASE' AND "quantity" > 0) OR
    ("type" = 'RESERVE' AND "quantity" = -1 AND "consumptionDayId" IS NOT NULL) OR
    ("type" = 'RELEASE' AND "quantity" = 1 AND "consumptionDayId" IS NOT NULL) OR
    ("type" = 'CONSUME' AND "quantity" = 0 AND "consumptionDayId" IS NOT NULL) OR
    ("type" = 'ADJUST' AND "quantity" <> 0));

ALTER TABLE "meal_selection"
  ADD CONSTRAINT "meal_selection_quantity" CHECK ("quantity" BETWEEN 1 AND 3),
  ADD CONSTRAINT "meal_selection_selected_has_option" CHECK (
    "status" <> 'SELECTED' OR ("menuOptionId" IS NOT NULL AND "recipeVersionId" IS NOT NULL));

ALTER TABLE "cutoff_policy"
  ADD CONSTRAINT "cutoff_policy_ranges" CHECK ("leadDays" BETWEEN 0 AND 14 AND "localMinute" BETWEEN 0 AND 1439);

-- Evidence and money: append-only (fp_append_only from Phase 2).
CREATE TRIGGER "order_event_append_only" BEFORE UPDATE OR DELETE ON "order_event"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "order_line_append_only" BEFORE UPDATE OR DELETE ON "order_line"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "financial_ledger_append_only" BEFORE UPDATE OR DELETE ON "financial_ledger_entry"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "entitlement_entry_append_only" BEFORE UPDATE OR DELETE ON "entitlement_entry"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "cutoff_policy_append_only" BEFORE UPDATE OR DELETE ON "cutoff_policy"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();

-- Provider events are never deleted; only the processing outcome is recorded, once.
CREATE FUNCTION "fp_payment_event_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'payment_event is append-only.' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD."processedAt" IS NOT NULL
     OR (to_jsonb(NEW) - ARRAY['processedAt','result','paymentIntentId']) <> (to_jsonb(OLD) - ARRAY['processedAt','result','paymentIntentId']) THEN
    RAISE EXCEPTION 'A processed payment event cannot change.' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "payment_event_history" BEFORE UPDATE OR DELETE ON "payment_event"
  FOR EACH ROW EXECUTE FUNCTION "fp_payment_event_guard"();

-- The available entitlement balance (Σ quantity) can never go below zero.
CREATE FUNCTION "fp_entitlement_balance_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  balance integer;
BEGIN
  SELECT COALESCE(SUM("quantity"), 0) INTO balance FROM "entitlement_entry"
    WHERE "subscriptionId" = NEW."subscriptionId";
  IF balance < 0 THEN
    RAISE EXCEPTION 'Entitlement balance of subscription % would be %.', NEW."subscriptionId", balance
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "entitlement_balance_non_negative" AFTER INSERT ON "entitlement_entry"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "fp_entitlement_balance_guard"();
