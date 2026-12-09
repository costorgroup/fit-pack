-- ADR 024: recipes get a picture (built-in drawing or validated SVG) for the builder and menus.
ALTER TABLE "recipe" ADD COLUMN "illustration" VARCHAR(40), ADD COLUMN "svgMarkup" TEXT;
