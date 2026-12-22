import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { catalogSchema } from "../node_modules/.cache/catalog-tests/modules/catalog/schemas/catalog.schemas.js";
import { CatalogService } from "../node_modules/.cache/catalog-tests/modules/catalog/services/catalog.service.js";
import { HomeService } from "../node_modules/.cache/catalog-tests/modules/home/services/home.service.js";
import { PrismaService } from "../node_modules/.cache/catalog-tests/prisma/services/prisma.service.js";

// Use a disposable PostgreSQL database with `prisma migrate deploy` applied.
const url = process.env.CATALOG_TEST_DATABASE_URL;

test(
  "catalog search migration installs all three generated title columns",
  { skip: !url && "Set CATALOG_TEST_DATABASE_URL to a migrated test database" },
  async () => {
    const db = new PrismaService({ DATABASE_URL: url });
    try {
      const columns = await db.$queryRaw`
        SELECT table_name AS "tableName", is_generated AS "generated", generation_expression AS "expression"
        FROM information_schema.columns
        WHERE table_schema = 'public' AND column_name = 'searchTitle'
          AND table_name IN ('Media', 'MediaTranslation', 'EpisodeTranslation')
        ORDER BY table_name
      `;
      assert.deepEqual(
        columns.map(({ tableName }) => tableName),
        ["EpisodeTranslation", "Media", "MediaTranslation"],
        "Apply prisma migrate deploy: migration 20261219000000_catalog_search_titles is required",
      );
      for (const column of columns) {
        assert.equal(column.generated, "ALWAYS");
        assert.match(column.expression, /catalog_fold_title/);
      }
    } finally {
      await db.$disconnect();
    }
  },
);

test(
  "catalog searches titles without accents and keeps availability, locale and filters",
  {
    skip: !url && "Set CATALOG_TEST_DATABASE_URL to a migrated test database",
  },
  async () => {
    const db = new PrismaService({ DATABASE_URL: url });
    const catalog = new CatalogService(db);
    const list = (q, filters = {}) => catalog.list(catalogSchema.parse({ q, ...filters }));
    const home = new HomeService(db, catalog);
    const userId = randomUUID();
    const profileId = randomUUID();
    const favorites = (q) => home.favorites(userId, profileId, "es", 1, 20, q);
    const storageId = randomUUID();
    const movieId = randomUUID();
    const hiddenId = randomUUID();
    const seriesId = randomUUID();
    const seasonId = randomUUID();
    const episodeId = randomUUID();
    const ids = [movieId, hiddenId, seriesId];
    const file = {
      storageId,
      originalName: "test.mp4",
      extension: "mp4",
      mimeType: "video/mp4",
      size: 100n,
      origin: "EXTERNAL",
      status: "READY",
    };

    try {
      await db.storage.create({
        data: { id: storageId, name: storageId, type: "LOCAL", credentials: "test" },
      });
      await db.media.create({
        data: {
          id: movieId,
          type: "MOVIE",
          originalTitle: "The Hangover",
          year: 2009,
          enabled: true,
          translations: { create: { locale: "es", title: "¿Qué pasó ayer?", overview: "" } },
          files: { create: { ...file, key: "movie.mp4" } },
        },
      });
      await db.media.create({
        data: {
          id: hiddenId,
          type: "MOVIE",
          originalTitle: "Qué pasó (not available)",
          year: 2009,
          enabled: true,
        },
      });
      await db.user.create({
        data: {
          id: userId,
          email: `${userId}@example.test`,
          name: "Catalog fixture",
          passwordHash: "unused",
          profiles: { create: { id: profileId, name: "Catalog fixture" } },
        },
      });
      await db.favorite.createMany({
        data: [movieId, hiddenId].map((mediaId) => ({ profileId, mediaId })),
      });
      await db.media.create({
        data: {
          id: seriesId,
          type: "SERIES",
          originalTitle: "La serie increíble",
          enabled: true,
          seasons: {
            create: {
              id: seasonId,
              number: 1,
              episodes: {
                create: {
                  id: episodeId,
                  number: 1,
                  locales: { create: { locale: "es", title: "Último capítulo", overview: "" } },
                  files: { create: { ...file, key: "episode.mp4" } },
                },
              },
            },
          },
        },
      });

      for (const search of ["que paso", "QUÉ PASÓ", "que\u0301 paso\u0301", "the hangover"]) {
        const result = await list(search, { type: "MOVIE", year: 2009, limit: 1 });
        assert.equal(result.total, 1);
        assert.equal(result.items[0].id, movieId);
        assert.equal(result.items[0].title, "¿Qué pasó ayer?");
      }
      const tvQuery = catalogSchema.parse({
        q: "que paso",
        locale: "es",
        profileId,
        page: 1,
        limit: 24,
      });
      const tvResult = await catalog.list(tvQuery);
      assert.deepEqual(
        tvResult.items.map(({ id }) => id),
        [movieId],
      );
      assert.equal(tvResult.limit, 24);
      assert.equal((await list("increible")).items[0].id, seriesId);
      assert.equal((await list("ultimo capitulo")).items[0].id, seriesId);
      assert.equal((await list("que paso", { year: 2010 })).total, 0);
      assert.equal((await list("que paso", { type: "SERIES" })).total, 0);
      assert.equal((await list("que paso", { page: 2, limit: 1 })).items.length, 0);
      assert.equal((await list("\u0301")).total, 0);
      assert.deepEqual(
        (await favorites("que paso")).items.map(({ id }) => id),
        [movieId],
      );
      assert.deepEqual(
        (await favorites("")).items.map(({ id }) => id),
        [movieId],
      );
      assert.equal((await favorites("\u0301")).total, 0);

      await db.mediaTranslation.update({
        where: { mediaId_locale: { mediaId: movieId, locale: "es" } },
        data: { title: "Después de la fiesta" },
      });
      assert.equal((await list("que paso")).total, 0);
      assert.equal((await list("despues de la fiesta")).items[0].title, "Después de la fiesta");
      await db.mediaTranslation.update({
        where: { mediaId_locale: { mediaId: movieId, locale: "es" } },
        data: { deleted: true },
      });
      assert.equal((await list("despues de la fiesta")).total, 0);
    } finally {
      try {
        await db.$transaction([
          db.favorite.deleteMany({ where: { profileId } }),
          db.profile.deleteMany({ where: { id: profileId } }),
          db.user.deleteMany({ where: { id: userId } }),
          db.mediaFile.deleteMany({ where: { storageId } }),
          db.episodeTranslation.deleteMany({ where: { episodeId } }),
          db.episode.deleteMany({ where: { id: episodeId } }),
          db.season.deleteMany({ where: { id: seasonId } }),
          db.mediaTranslation.deleteMany({ where: { mediaId: { in: ids } } }),
          db.media.deleteMany({ where: { id: { in: ids } } }),
          db.storage.deleteMany({ where: { id: storageId } }),
        ]);
      } finally {
        await db.$disconnect();
      }
    }
  },
);
