-- The admission limit now comes from the current, non-deleted Profile count.
-- Deploy the updated server (or stop old instances) before dropping this column:
-- older server binaries still query the independent setting.
ALTER TABLE "User" DROP COLUMN "maxStreams";
