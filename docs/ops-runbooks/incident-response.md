# Incident response (pilot)

1. **Food safety first.** Possible contamination, allergen mix-up or temperature breach: stop
   packing/dispatch of the affected batch (reject it in Proizvodnja), quarantine the lots
   (Sledljivost → karantin), list affected customers (lot → batches → customers) and call them.
   Inform the HACCP specialist; keep all records (they are append-only).
2. **Payments.** Provider outage: checkout fails safely (no order is paid without a signed
   event). Duplicate/missing webhooks are idempotent. Run reconciliation for the day afterwards.
3. **Fiscal outage.** Receipts queue and retry automatically; after 8 attempts use "Pokušaj
   ponovo". Check the legal deadline with the accountant if the outage lasts.
4. **Delivery.** Van too warm → route cannot start; move boxes to another refrigerated van
   (cancel and re-plan the route). Customer absent → failed stop → reattempt within use-by or
   discard and compensate (refund/credit with a reason).
5. **Data/security.** Suspected account compromise: revoke sessions (user → sessions), reset
   password, check the audit log. Database problem: see backup-restore.md.
6. Write a short report: timeline, customers affected, money affected, follow-ups.
