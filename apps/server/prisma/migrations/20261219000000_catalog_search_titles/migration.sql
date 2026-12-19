BEGIN;

-- Match the NFD folding used by the catalog search input without changing display titles.
CREATE FUNCTION catalog_fold_title(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$ SELECT regexp_replace(normalize(value, NFD) COLLATE "C", U&'[\0300-\036f]', '', 'g') $$;

ALTER TABLE "Media"
  ADD COLUMN "searchTitle" text GENERATED ALWAYS AS (catalog_fold_title("originalTitle")) STORED NOT NULL;
ALTER TABLE "MediaTranslation"
  ADD COLUMN "searchTitle" text GENERATED ALWAYS AS (catalog_fold_title("title")) STORED NOT NULL;
ALTER TABLE "EpisodeTranslation"
  ADD COLUMN "searchTitle" text GENERATED ALWAYS AS (catalog_fold_title("title")) STORED NOT NULL;

COMMIT;
