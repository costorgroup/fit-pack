-- Feature switches (ADR 033): technical features an administrator turns on or off, starting
-- with account sign-up. Keys and defaults live in code; a missing row means the default.

-- CreateTable
CREATE TABLE "feature_switch" (
    "key" VARCHAR(64) NOT NULL,
    "isEnabled" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedById" UUID,

    CONSTRAINT "feature_switch_pkey" PRIMARY KEY ("key")
);

-- Permission for the switches, granted to the super administrator only. The development seed
-- keeps the mapping in step; production gets it here.
INSERT INTO "permission" ("id", "code", "description", "createdAt")
VALUES (gen_random_uuid(), 'settings.features', 'Funkcije: uključivanje i isključivanje (npr. otvaranje naloga)', now())
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "role" r, "permission" p
WHERE p."code" = 'settings.features' AND r."code" = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;
