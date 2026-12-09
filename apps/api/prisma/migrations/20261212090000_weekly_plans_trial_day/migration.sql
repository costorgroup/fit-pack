-- ADR 029: plans of 7 or 21 days (1 or 3 weeks; weekdays only or every day) and a one-day trial.

ALTER TABLE "plan_duration" ADD COLUMN "weeks" INTEGER;

-- A weekly plan covers whole weeks; its meal days follow the customer's 5 or 7 days a week.
ALTER TABLE "plan_duration"
  ADD CONSTRAINT "plan_duration_weeks" CHECK (
    "weeks" IS NULL OR ("weeks" BETWEEN 1 AND 8 AND "consumptionDays" = "weeks" * 7)
  );

INSERT INTO "plan_duration" ("id", "code", "label", "consumptionDays", "weeks", "isTrial", "sortOrder", "isActive")
VALUES
  (gen_random_uuid(), 'TRIAL1', 'Probni dan', 1, NULL, TRUE, 10, TRUE),
  (gen_random_uuid(), 'W1', '7 dana', 7, 1, FALSE, 20, TRUE),
  (gen_random_uuid(), 'W3', '21 dan', 21, 3, FALSE, 30, TRUE)
ON CONFLICT ("code") DO NOTHING;

-- Earlier offers stay readable for existing quotes, orders and subscriptions; no longer sold.
UPDATE "plan_duration" SET "isActive" = FALSE WHERE "code" IN ('TRIAL2', 'D5', 'D10', 'D20');
