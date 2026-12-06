CREATE UNIQUE INDEX "User_single_root" ON "User" ("role") WHERE "role" = 'ROOT';
ALTER TABLE "ServerSettings" ADD CONSTRAINT "ServerSettings_true_singleton" CHECK ("singleton" IS TRUE);
ALTER TABLE "MediaFile" ADD CONSTRAINT "MediaFile_one_target" CHECK (num_nonnulls("mediaId", "episodeId") = 1);
ALTER TABLE "WatchProgress" ADD CONSTRAINT "WatchProgress_one_target" CHECK (num_nonnulls("mediaId", "episodeId") = 1);
CREATE FUNCTION zynema_check_media_type() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  expected "MediaType";
BEGIN
  IF TG_TABLE_NAME = 'Season' THEN
    expected := 'SERIES';
  ELSE
    expected := 'MOVIE';
  END IF;
  IF NEW."mediaId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Media" WHERE "id" = NEW."mediaId" AND "type" = expected
  ) THEN
    RAISE EXCEPTION 'Invalid media type for association' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION zynema_prevent_media_type_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."type" IS DISTINCT FROM OLD."type" THEN
    RAISE EXCEPTION 'Media type is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER media_type_is_immutable
  BEFORE UPDATE OF "type" ON "Media"
  FOR EACH ROW EXECUTE FUNCTION zynema_prevent_media_type_change();
CREATE TRIGGER file_movie_type
  BEFORE INSERT OR UPDATE OF "mediaId" ON "MediaFile"
  FOR EACH ROW EXECUTE FUNCTION zynema_check_media_type();
CREATE TRIGGER progress_movie_type
  BEFORE INSERT OR UPDATE OF "mediaId" ON "WatchProgress"
  FOR EACH ROW EXECUTE FUNCTION zynema_check_media_type();
CREATE TRIGGER season_series_type
  BEFORE INSERT OR UPDATE OF "mediaId" ON "Season"
  FOR EACH ROW EXECUTE FUNCTION zynema_check_media_type();
