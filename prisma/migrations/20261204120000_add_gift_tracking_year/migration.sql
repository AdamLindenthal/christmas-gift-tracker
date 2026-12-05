BEGIN;

-- All records created before year tracking belong to Christmas 2025.
ALTER TABLE "Person" ADD COLUMN "year" INTEGER NOT NULL DEFAULT 2025;
ALTER TABLE "Gift" ADD COLUMN "year" INTEGER NOT NULL DEFAULT 2025;

ALTER TABLE "Person" ALTER COLUMN "year" DROP DEFAULT;
ALTER TABLE "Gift" ALTER COLUMN "year" DROP DEFAULT;

CREATE INDEX "Person_year_name_idx" ON "Person"("year", "name");
CREATE INDEX "Gift_year_createdAt_idx" ON "Gift"("year", "createdAt");

COMMIT;
