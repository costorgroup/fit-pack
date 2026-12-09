-- DropForeignKey
ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_actorUserId_fkey";

-- DropIndex
DROP INDEX "user_role_user_role_scope_key";

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
