-- Configure TMDB_ACCESS_TOKEN in the server environment before applying this migration.
-- Existing encrypted TMDB credentials are deliberately not exported or copied.
BEGIN;
ALTER TABLE "ServerSettings" DROP COLUMN IF EXISTS "tmdbToken";

-- Block concurrent account/profile changes during the one-off, idempotent backfill.
LOCK TABLE "User", "Profile" IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO "Profile" ("id", "userId", "name", "createdAt", "updatedAt", "deleted")
SELECT gen_random_uuid(), u."id", u."name", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, false
FROM "User" u
WHERE u."deleted" = false
  AND NOT EXISTS (
    SELECT 1 FROM "Profile" p WHERE p."userId" = u."id" AND p."deleted" = false
  );
COMMIT;
