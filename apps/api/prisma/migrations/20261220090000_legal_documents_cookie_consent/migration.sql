-- CreateEnum
CREATE TYPE "LegalDocumentType" AS ENUM ('TERMS_AND_CONDITIONS', 'PRIVACY_POLICY', 'COOKIE_POLICY');

-- CreateEnum
CREATE TYPE "LegalDocumentStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "LegalAcceptanceAction" AS ENUM ('ACCEPTED', 'ACKNOWLEDGED');

-- CreateEnum
CREATE TYPE "CookieCategoryStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CookieTechnology" AS ENUM ('HTTP_COOKIE', 'LOCAL_STORAGE', 'SESSION_STORAGE', 'INDEXED_DB', 'DEVICE_STORAGE', 'SDK', 'PIXEL');

-- CreateEnum
CREATE TYPE "CookieParty" AS ENUM ('FIRST_PARTY', 'THIRD_PARTY');

-- CreateEnum
CREATE TYPE "CookieDurationUnit" AS ENUM ('SESSION', 'MINUTES', 'HOURS', 'DAYS', 'MONTHS', 'YEARS', 'PERSISTENT');

-- CreateEnum
CREATE TYPE "CookieConsentDecision" AS ENUM ('ACCEPT_ALL', 'NECESSARY_ONLY', 'CUSTOM', 'WITHDRAW');

-- CreateTable
CREATE TABLE "legal_document_version" (
    "id" UUID NOT NULL,
    "type" "LegalDocumentType" NOT NULL,
    "jurisdiction" VARCHAR(8) NOT NULL DEFAULT 'RS',
    "locale" VARCHAR(16) NOT NULL DEFAULT 'sr-Latn-RS',
    "versionLabel" VARCHAR(32) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "content" TEXT NOT NULL,
    "contentHash" CHAR(64),
    "changeSummary" VARCHAR(1000),
    "requiresReview" BOOLEAN NOT NULL DEFAULT true,
    "status" "LegalDocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveAt" TIMESTAMPTZ(3),
    "publishedAt" TIMESTAMPTZ(3),
    "supersededAt" TIMESTAMPTZ(3),
    "legalReviewer" VARCHAR(160),
    "legalReviewedAt" TIMESTAMPTZ(3),
    "copiedFromId" UUID,
    "provenance" VARCHAR(200),
    "createdById" UUID,
    "updatedById" UUID,
    "publishedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "legal_document_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_legal_acceptance" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "documentVersionId" UUID NOT NULL,
    "action" "LegalAcceptanceAction" NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "context" VARCHAR(20) NOT NULL,
    "clientType" "ClientType" NOT NULL,
    "locale" VARCHAR(16) NOT NULL,
    "contentHash" CHAR(64) NOT NULL,

    CONSTRAINT "user_legal_acceptance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cookie_category" (
    "id" UUID NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "description" VARCHAR(1000) NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "status" "CookieCategoryStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedById" UUID,

    CONSTRAINT "cookie_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cookie_definition" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "provider" VARCHAR(120) NOT NULL,
    "party" "CookieParty" NOT NULL,
    "technology" "CookieTechnology" NOT NULL,
    "purpose" VARCHAR(1000) NOT NULL,
    "integrationKey" VARCHAR(60),
    "privacyPolicyUrl" VARCHAR(500),
    "domain" VARCHAR(200),
    "path" VARCHAR(200),
    "durationUnit" "CookieDurationUnit" NOT NULL,
    "durationValue" INTEGER,
    "applications" VARCHAR(16)[],
    "archivedAt" TIMESTAMPTZ(3),
    "createdById" UUID,
    "updatedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cookie_definition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cookie_consent_revision" (
    "id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "categoryVersions" JSONB NOT NULL,
    "materialKeys" VARCHAR(40)[],
    "changeSummary" VARCHAR(1000) NOT NULL,
    "publishedById" UUID NOT NULL,
    "publishedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cookie_consent_revision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cookie_consent_receipt" (
    "id" UUID NOT NULL,
    "consentId" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "application" VARCHAR(16) NOT NULL,
    "decision" "CookieConsentDecision" NOT NULL,
    "choices" JSONB NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cookie_consent_receipt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "legal_document_version_type_status_idx" ON "legal_document_version"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "legal_document_version_type_jurisdiction_locale_versionLabe_key" ON "legal_document_version"("type", "jurisdiction", "locale", "versionLabel");

-- CreateIndex
CREATE INDEX "user_legal_acceptance_documentVersionId_action_idx" ON "user_legal_acceptance"("documentVersionId", "action");

-- CreateIndex
CREATE UNIQUE INDEX "user_legal_acceptance_userId_documentVersionId_action_key" ON "user_legal_acceptance"("userId", "documentVersionId", "action");

-- CreateIndex
CREATE UNIQUE INDEX "cookie_category_key_key" ON "cookie_category"("key");

-- CreateIndex
CREATE INDEX "cookie_definition_categoryId_idx" ON "cookie_definition"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "cookie_consent_revision_number_key" ON "cookie_consent_revision"("number");

-- CreateIndex
CREATE INDEX "cookie_consent_receipt_consentId_recordedAt_idx" ON "cookie_consent_receipt"("consentId", "recordedAt");

-- CreateIndex
CREATE INDEX "cookie_consent_receipt_revisionId_decision_idx" ON "cookie_consent_receipt"("revisionId", "decision");

-- CreateIndex
CREATE INDEX "cookie_consent_receipt_recordedAt_idx" ON "cookie_consent_receipt"("recordedAt");

-- AddForeignKey
ALTER TABLE "legal_document_version" ADD CONSTRAINT "legal_document_version_copiedFromId_fkey" FOREIGN KEY ("copiedFromId") REFERENCES "legal_document_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_document_version" ADD CONSTRAINT "legal_document_version_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_document_version" ADD CONSTRAINT "legal_document_version_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_document_version" ADD CONSTRAINT "legal_document_version_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_legal_acceptance" ADD CONSTRAINT "user_legal_acceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_legal_acceptance" ADD CONSTRAINT "user_legal_acceptance_documentVersionId_fkey" FOREIGN KEY ("documentVersionId") REFERENCES "legal_document_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cookie_definition" ADD CONSTRAINT "cookie_definition_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "cookie_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cookie_consent_revision" ADD CONSTRAINT "cookie_consent_revision_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cookie_consent_receipt" ADD CONSTRAINT "cookie_consent_receipt_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "cookie_consent_revision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── Hand-written (ADR 037) ───────────────────────────────────────────────────

-- At most one version in force per document type and scope.
CREATE UNIQUE INDEX "legal_document_version_one_active"
  ON "legal_document_version" ("type", "jurisdiction", "locale")
  WHERE "status" = 'ACTIVE';

-- A published (or superseded) version's text and metadata never change; only the
-- ACTIVE → SUPERSEDED transition is allowed. Published versions cannot be deleted.
CREATE FUNCTION "fp_legal_version_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" IN ('ACTIVE', 'SUPERSEDED') THEN
      RAISE EXCEPTION 'published legal document versions cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."status" IN ('ACTIVE', 'SUPERSEDED', 'DISCARDED') AND (
       NEW."type" IS DISTINCT FROM OLD."type"
    OR NEW."jurisdiction" IS DISTINCT FROM OLD."jurisdiction"
    OR NEW."locale" IS DISTINCT FROM OLD."locale"
    OR NEW."versionLabel" IS DISTINCT FROM OLD."versionLabel"
    OR NEW."title" IS DISTINCT FROM OLD."title"
    OR NEW."content" IS DISTINCT FROM OLD."content"
    OR NEW."contentHash" IS DISTINCT FROM OLD."contentHash"
    OR NEW."changeSummary" IS DISTINCT FROM OLD."changeSummary"
    OR NEW."requiresReview" IS DISTINCT FROM OLD."requiresReview"
    OR NEW."effectiveAt" IS DISTINCT FROM OLD."effectiveAt"
    OR NEW."publishedAt" IS DISTINCT FROM OLD."publishedAt"
    OR NEW."publishedById" IS DISTINCT FROM OLD."publishedById"
    OR NEW."legalReviewer" IS DISTINCT FROM OLD."legalReviewer"
    OR NEW."legalReviewedAt" IS DISTINCT FROM OLD."legalReviewedAt"
  ) THEN
    RAISE EXCEPTION 'published legal document versions are immutable';
  END IF;
  IF OLD."status" = 'SUPERSEDED' AND NEW."status" <> 'SUPERSEDED' THEN
    RAISE EXCEPTION 'a superseded legal document version cannot become active again';
  END IF;
  IF OLD."status" = 'DISCARDED' AND NEW."status" <> 'DISCARDED' THEN
    RAISE EXCEPTION 'a discarded draft cannot be restored';
  END IF;
  IF OLD."status" = 'ACTIVE' AND NEW."status" NOT IN ('ACTIVE', 'SUPERSEDED') THEN
    RAISE EXCEPTION 'an active legal document version can only be superseded';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "legal_document_version_guard"
  BEFORE UPDATE OR DELETE ON "legal_document_version"
  FOR EACH ROW EXECUTE FUNCTION "fp_legal_version_guard"();

-- Evidence never changes. (Rows may be removed only by a documented retention procedure.)
CREATE FUNCTION "fp_no_update"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME;
END $$;

CREATE TRIGGER "user_legal_acceptance_no_update" BEFORE UPDATE ON "user_legal_acceptance"
  FOR EACH ROW EXECUTE FUNCTION "fp_no_update"();
CREATE TRIGGER "cookie_consent_receipt_no_update" BEFORE UPDATE ON "cookie_consent_receipt"
  FOR EACH ROW EXECUTE FUNCTION "fp_no_update"();
CREATE TRIGGER "cookie_consent_revision_immutable" BEFORE UPDATE OR DELETE ON "cookie_consent_revision"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();

ALTER TABLE "cookie_category" ADD CONSTRAINT "cookie_category_key_format"
  CHECK ("key" ~ '^[a-z][a-z0-9_]{1,39}$');
-- The required category is `necessary` and only that one.
ALTER TABLE "cookie_category" ADD CONSTRAINT "cookie_category_required_is_necessary"
  CHECK (("key" = 'necessary') = "required");
ALTER TABLE "cookie_definition" ADD CONSTRAINT "cookie_definition_duration"
  CHECK (("durationUnit" IN ('SESSION', 'PERSISTENT')) = ("durationValue" IS NULL)
    AND ("durationValue" IS NULL OR "durationValue" > 0));
ALTER TABLE "cookie_definition" ADD CONSTRAINT "cookie_definition_policy_url"
  CHECK ("privacyPolicyUrl" IS NULL OR "privacyPolicyUrl" ~ '^https://');

-- Consent purposes (metadata only; labels can be edited in admin). Nothing is published here:
-- an administrator reviews the registry and publishes the first revision.
INSERT INTO "cookie_category" ("id", "key", "label", "description", "required", "sortOrder", "status", "updatedAt") VALUES
  (gen_random_uuid(), 'necessary', 'Neophodni', 'Bez njih FitPack ne radi: prijava i bezbednost naloga, plaćanje i pretplata, zaštita od zloupotrebe i podešavanja koja ste sami izabrali (tema, izbor kolačića). Uvek su uključeni.', true, 10, 'ACTIVE', now()),
  (gen_random_uuid(), 'functional', 'Funkcionalni', 'Pamte dodatna podešavanja i olakšavaju korišćenje, ali usluga radi i bez njih.', false, 20, 'ACTIVE', now()),
  (gen_random_uuid(), 'analytics', 'Analitički', 'Merenje korišćenja (koje stranice se otvaraju, gde nastaju greške) da bismo poboljšali uslugu.', false, 30, 'ACTIVE', now()),
  (gen_random_uuid(), 'marketing', 'Marketinški', 'Oglašavanje i praćenje uspešnosti kampanja kod partnera.', false, 40, 'ACTIVE', now())
ON CONFLICT ("key") DO NOTHING;

-- Earlier CMS legal pages become UNPUBLISHED drafts with provenance; an administrator reviews
-- and publishes them. Nobody is marked as having accepted anything.
INSERT INTO "legal_document_version" ("id", "type", "versionLabel", "title", "content", "changeSummary", "status", "provenance", "createdAt", "updatedAt")
SELECT gen_random_uuid(),
       CASE p."slug" WHEN 'terms' THEN 'TERMS_AND_CONDITIONS'::"LegalDocumentType"
                     WHEN 'privacy' THEN 'PRIVACY_POLICY'::"LegalDocumentType"
                     ELSE 'COOKIE_POLICY'::"LegalDocumentType" END,
       'nacrt-cms-v' || p."version",
       p."title",
       p."body",
       NULL,
       'DRAFT',
       'Preneto iz CMS stranice „' || p."slug" || '” v' || p."version"
         || CASE WHEN p."legalReviewedAt" IS NULL THEN ' (bez pravnog pregleda)' ELSE ' (pregledao: ' || p."legalReviewer" || ')' END,
       now(), now()
FROM "cms_page" p
WHERE p."kind" = 'LEGAL' AND p."slug" IN ('terms', 'privacy', 'cookies');

-- Who may edit (drafts, categories, registry) and who may publish.
INSERT INTO "permission" ("id", "code", "description", "createdAt") VALUES
  (gen_random_uuid(), 'legal.manage', 'Pravni dokumenti i kolačići: nacrti, kategorije i registar', now()),
  (gen_random_uuid(), 'legal.publish', 'Objavljivanje pravnih dokumenata i podešavanja kolačića', now())
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permission" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "role" r, "permission" p
WHERE (p."code" = 'legal.manage' AND r."code" IN ('SUPER_ADMIN', 'CONTENT_EDITOR'))
   OR (p."code" = 'legal.publish' AND r."code" = 'SUPER_ADMIN')
ON CONFLICT DO NOTHING;
