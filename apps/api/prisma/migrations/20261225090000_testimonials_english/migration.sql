-- English texts of the website next to the Serbian ones, and customer testimonials (ADR 044).
ALTER TABLE "recipe" ADD COLUMN "nameEn" VARCHAR(160);
ALTER TABLE "cms_page" ADD COLUMN "titleEn" VARCHAR(160),
ADD COLUMN "summaryEn" VARCHAR(300),
ADD COLUMN "bodyEn" TEXT;
ALTER TABLE "faq_entry" ADD COLUMN "questionEn" VARCHAR(300),
ADD COLUMN "answerEn" VARCHAR(3000);

CREATE TABLE "testimonial" (
    "id" UUID NOT NULL,
    "authorName" VARCHAR(80) NOT NULL,
    "detail" VARCHAR(120),
    "quote" VARCHAR(600) NOT NULL,
    "quoteEn" VARCHAR(600),
    "consentConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "testimonial_pkey" PRIMARY KEY ("id"),
    -- A customer's words go public only with their consent.
    CONSTRAINT "testimonial_consent" CHECK (NOT "isPublished" OR "consentConfirmed")
);
CREATE INDEX "testimonial_isPublished_sortOrder_idx" ON "testimonial"("isPublished", "sortOrder");
