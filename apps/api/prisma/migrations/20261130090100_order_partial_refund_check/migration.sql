-- A confirmed order may also be partially refunded (separate migration: the enum value
-- added in 20261130090000 cannot be used in the transaction that adds it).
ALTER TABLE "order" DROP CONSTRAINT "order_confirmed_payment";
ALTER TABLE "order" ADD CONSTRAINT "order_confirmed_payment" CHECK (
  "status" <> 'CONFIRMED' OR "paymentStatus" IN ('PAID', 'COD_PENDING', 'COD_COLLECTED', 'PARTIALLY_REFUNDED', 'REFUNDED'));
