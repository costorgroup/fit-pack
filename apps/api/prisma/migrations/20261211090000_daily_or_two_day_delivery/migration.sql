-- ADR 026: customers choose weekdays only (5) or every day (7), and one delivery a day or one
-- every two days. Delivery per meal (MULTIPLE_DAILY) and 6 days a week are no longer offered.
-- Existing quotes, orders, subscriptions and published price books keep their values as
-- history; the checks below apply to new rows only (NOT VALID).

-- Delivery per meal is switched off everywhere and its windows stop being offered.
UPDATE "delivery_mode_setting" SET "isEnabled" = false, "updatedAt" = CURRENT_TIMESTAMP
 WHERE "mode" = 'MULTIPLE_DAILY' AND "isEnabled";
UPDATE "delivery_window_template" w SET "isActive" = false, "updatedAt" = CURRENT_TIMESTAMP
  FROM "delivery_period" p
 WHERE p."id" = w."deliveryPeriodId" AND p."mode" = 'MULTIPLE_DAILY' AND w."isActive";
ALTER TABLE "delivery_mode_setting" ADD CONSTRAINT "delivery_mode_setting_no_per_meal"
  CHECK ("mode" <> 'MULTIPLE_DAILY' OR NOT "isEnabled");

-- New prices, quotes and subscriptions: 5 or 7 days, daily or every-two-days delivery.
ALTER TABLE "package_price" ADD CONSTRAINT "package_price_offered_combo"
  CHECK ("daysPerWeek" IN (5, 7) AND "deliveryMode" <> 'MULTIPLE_DAILY') NOT VALID;
ALTER TABLE "quote" ADD CONSTRAINT "quote_offered_combo"
  CHECK ("daysPerWeek" IN (5, 7) AND "deliveryMode" <> 'MULTIPLE_DAILY') NOT VALID;
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_offered_combo"
  CHECK ("daysPerWeek" IN (5, 7) AND "deliveryMode" <> 'MULTIPLE_DAILY') NOT VALID;
