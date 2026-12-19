import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { MetadataController } from "../node_modules/.cache/metadata-tests/modules/metadata/controllers/metadata.controller.js";
import { TmdbService } from "../node_modules/.cache/metadata-tests/modules/metadata/services/tmdb.service.js";
import { EpisodeMetadataService } from "../node_modules/.cache/metadata-tests/modules/metadata/services/episode-metadata.service.js";

test("season preview validates identifiers and supports season zero", async () => {
  const calls = [];
  const controller = new MetadataController({
    season: async (...args) => {
      calls.push(args);
      return { episodes: [] };
    },
  });
  assert.deepEqual(await controller.season({ tmdbId: "42", season: "0" }), { episodes: [] });
  assert.deepEqual(calls, [[42, 0]]);
  for (const input of [
    { tmdbId: "0", season: "1" },
    { tmdbId: "42", season: "-1" },
    { tmdbId: "42", season: "1000" },
    { tmdbId: "42", season: "1.5" },
    { tmdbId: "42" },
  ]) {
    assert.throws(() => controller.season(input), /VALIDATION_FAILED/);
  }
  assert.equal(calls.length, 1);
});

test("preview and episode resolution use the same localized season metadata", async (context) => {
  const requests = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    const request = new URL(url);
    requests.push(request);
    assert.equal(options.headers.Authorization, "Bearer test-token");
    const language = request.searchParams.get("language");
    return Response.json({
      id: 100,
      name: "Specials",
      overview: "Season synopsis",
      poster_path: "/season.jpg",
      episodes: [
        {
          episode_number: 1,
          name: language === "es-MX" ? "" : "Special one",
          overview: "Synopsis",
          still_path: "/one.jpg",
        },
        { episode_number: 2, name: "Special two", overview: "Second synopsis", still_path: null },
      ],
    });
  });
  const tmdb = new TmdbService({ TMDB_ACCESS_TOKEN: "test-token" });
  const preview = await new MetadataController(tmdb).season({ tmdbId: "42", season: "0" });
  assert.equal(requests.length, 3);
  assert.ok(requests.every((request) => request.pathname === "/3/tv/42/season/0"));
  assert.deepEqual(
    new Set(requests.map((request) => request.searchParams.get("language"))),
    new Set(["es-MX", "en-US", "pt-BR"]),
  );
  assert.deepEqual(
    preview.episodes.map(({ number }) => number),
    [1, 2],
  );
  assert.equal(
    preview.episodes[0].translations.find(({ locale }) => locale === "es").title,
    "Special one",
  );
  assert.equal(preview.episodes[0].still, "https://image.tmdb.org/t/p/w500/one.jpg");
  const resolver = new EpisodeMetadataService(
    {
      media: { findFirst: async () => ({ tmdbId: 42 }) },
      episode: { findFirst: async () => null },
    },
    tmdb,
  );
  let applied;
  resolver.persist = async (...args) => {
    applied = args;
    return { id: "episode-id" };
  };
  assert.deepEqual(await resolver.resolve("series-id", 0, 2), { id: "episode-id" });
  assert.deepEqual(applied, ["series-id", 0, 2, preview.metadata, preview.episodes[1], undefined]);
  await assert.rejects(resolver.resolve("series-id", 0, 3), /NOT_FOUND/);
});

test("title metadata stores a movie runtime or a consistent episode runtime", async (context) => {
  context.mock.method(globalThis, "fetch", async (url) => {
    const path = new URL(url).pathname;
    if (path === "/3/movie/42") return Response.json({ id: 42, title: "Orbit", runtime: 112 });
    return Response.json({
      id: 42,
      name: "Orbit",
      episode_run_time: path.endsWith("/43") ? [25, 40] : [45, 45],
    });
  });
  const tmdb = new TmdbService({ TMDB_ACCESS_TOKEN: "test-token" });
  for (const [type, id, expected] of [
    ["MOVIE", 42, 112],
    ["SERIES", 42, 45],
    ["SERIES", 43, null],
  ]) {
    const title = await tmdb.details(type, id);
    assert.deepEqual(
      title.locales.map(({ metadata }) => metadata.runtime),
      [expected, expected, expected],
    );
  }
});

test("unconfigured TMDB reports a recoverable error without fetching", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", () => assert.fail("must not fetch"));
  const controller = new MetadataController(new TmdbService({ TMDB_ACCESS_TOKEN: "" }));
  await assert.rejects(controller.season({ tmdbId: "42", season: "1" }), /TMDB_NOT_CONFIGURED/);
  assert.equal(fetch.mock.callCount(), 0);
});
