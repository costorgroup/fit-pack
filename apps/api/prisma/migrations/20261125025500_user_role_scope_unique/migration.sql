-- Unique role assignment per (user, role, scope). NULL city/kitchen means "global" and must
-- compare equal, hence NULLS NOT DISTINCT (PostgreSQL 15+). Declared in schema.prisma as
-- @@unique so Prisma does not treat the index as drift and drop it.
CREATE UNIQUE INDEX "user_role_user_role_scope_key"
  ON "user_role" ("userId", "roleId", "cityId", "kitchenId") NULLS NOT DISTINCT;
