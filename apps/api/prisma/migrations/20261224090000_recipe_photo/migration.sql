-- Photo of a meal, served by the API, with its author and licence (ADR 039).
ALTER TABLE "recipe" ADD COLUMN "photoFile" VARCHAR(120),
ADD COLUMN "photoCredit" VARCHAR(200);
