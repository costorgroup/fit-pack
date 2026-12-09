-- ADR 030: renewal reminders and one-click renewal.

ALTER TABLE "notification_preference" ADD COLUMN "renewalReminders" BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE "quote" ADD COLUMN "renewalOfSubscriptionId" UUID;
ALTER TABLE "quote"
  ADD CONSTRAINT "quote_renewalOfSubscriptionId_fkey" FOREIGN KEY ("renewalOfSubscriptionId")
  REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "quote_renewalOfSubscriptionId_idx" ON "quote" ("renewalOfSubscriptionId");
