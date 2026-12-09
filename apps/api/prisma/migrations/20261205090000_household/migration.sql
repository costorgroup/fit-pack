-- AlterTable
ALTER TABLE "payment_intent" ADD COLUMN     "groupId" UUID;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "householdLabel" VARCHAR(40),
ADD COLUMN     "managedById" UUID;

-- CreateTable
CREATE TABLE "payment_group" (
    "id" UUID NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "userId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(100) NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "status" "PaymentIntentStatus" NOT NULL,
    "providerReference" VARCHAR(120),
    "redirectUrl" VARCHAR(2048),
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "paidAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_group_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_group_number_key" ON "payment_group"("number");

-- CreateIndex
CREATE UNIQUE INDEX "payment_group_provider_providerReference_key" ON "payment_group"("provider", "providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_group_userId_idempotencyKey_key" ON "payment_group"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_intent_groupId_idx" ON "payment_intent"("groupId");

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_managedById_fkey" FOREIGN KEY ("managedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_intent" ADD CONSTRAINT "payment_intent_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "payment_group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_group" ADD CONSTRAINT "payment_group_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "user_managedById_idx" ON "user"("managedById");
