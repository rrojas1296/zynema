import assert from "node:assert/strict";
import { test } from "node:test";
import { heroImageSource } from "../src/features/catalog/utils/hero-image.ts";

test("web heroes request original TMDB artwork, including the poster fallback", () => {
  for (const size of ["w1280", "w500", "w780", "h632", "original"])
    assert.equal(
      heroImageSource(`https://image.tmdb.org/t/p/${size}/art.jpg`),
      "https://image.tmdb.org/t/p/original/art.jpg",
    );
  assert.equal(
    heroImageSource("https://image.tmdb.org/t/p/w500/art.png?version=2#image"),
    "https://image.tmdb.org/t/p/original/art.png?version=2#image",
  );
});

test("missing and custom artwork stays unchanged; unrelated hosts and paths are not rewritten", () => {
  assert.equal(heroImageSource(null), null);
  for (const source of [
    "",
    "/images/w500/art.jpg",
    "https://cdn.example/art.jpg",
    "https://image.tmdb.org.example/t/p/w500/art.jpg",
    "https://image.tmdb.org:8443/t/p/w500/art.jpg",
    "https://image.tmdb.org/custom/w500/art.jpg",
    "data:image/png;base64,AA==",
  ])
    assert.equal(heroImageSource(source), source);
});
