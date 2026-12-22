BEGIN;

ALTER TABLE "Profile" ADD COLUMN "avatarGradient" TEXT[];

-- Preserve the existing web/Android identity for every UUID, including ROOT,
-- photo avatars and soft-deleted profiles. Modulo 8 matches the old uint32 hash
-- because 8 divides 2^32. This helper exists only during the migration.
CREATE FUNCTION pg_temp.profile_avatar_gradient(profile_id UUID) RETURNS TEXT[]
LANGUAGE plpgsql IMMUTABLE STRICT AS $$
DECLARE
  gradient_index INTEGER := 0;
  character_index INTEGER;
BEGIN
  FOR character_index IN 1..length(profile_id::text) LOOP
    gradient_index := (gradient_index * 31 + ascii(substr(profile_id::text, character_index, 1))) % 8;
  END LOOP;
  RETURN CASE gradient_index
    WHEN 0 THEN ARRAY['#312e81', '#6d28d9', '#a21caf']
    WHEN 1 THEN ARRAY['#0c4a6e', '#1d4ed8', '#4338ca']
    WHEN 2 THEN ARRAY['#134e4a', '#0f766e', '#155e75']
    WHEN 3 THEN ARRAY['#7c2d12', '#9a3412', '#9f1239']
    WHEN 4 THEN ARRAY['#831843', '#9f1239', '#86198f']
    WHEN 5 THEN ARRAY['#14532d', '#166534', '#3f6212']
    WHEN 6 THEN ARRAY['#4c1d95', '#7e22ce', '#3730a3']
    ELSE ARRAY['#1e3a8a', '#0369a1', '#115e59']
  END;
END;
$$;

UPDATE "Profile" SET "avatarGradient" = pg_temp.profile_avatar_gradient("id")
WHERE "avatarGradient" IS NULL;
DROP FUNCTION pg_temp.profile_avatar_gradient(UUID);

-- Old writers remain usable during an upgrade. Updated writers explicitly
-- assign their own palette at creation; the database always stores real stops.
ALTER TABLE "Profile" ALTER COLUMN "avatarGradient" SET NOT NULL;
ALTER TABLE "Profile" ALTER COLUMN "avatarGradient" SET DEFAULT ARRAY['#312e81', '#6d28d9', '#a21caf'];
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_avatarGradient_valid" CHECK (
  array_ndims("avatarGradient") = 1 AND array_lower("avatarGradient", 1) = 1
  AND cardinality("avatarGradient") = 3
  AND array_position("avatarGradient", NULL) IS NULL
  AND "avatarGradient"[1] ~ '^#[0-9a-f]{6}$'
  AND "avatarGradient"[2] ~ '^#[0-9a-f]{6}$'
  AND "avatarGradient"[3] ~ '^#[0-9a-f]{6}$'
);

COMMIT;
