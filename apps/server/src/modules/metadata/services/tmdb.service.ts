import {
  BadGatewayException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { z } from "zod";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import type { MediaType } from "../../../generated/prisma/client.js";

const api = "https://api.themoviedb.org/3";
const languages = { es: "es-MX", en: "en-US", pt: "pt-BR" } as const;
export type Locale = keyof typeof languages;
const media = z.object({
  id: z.number().int(),
  title: z.string().optional(),
  name: z.string().optional(),
  original_title: z.string().optional(),
  original_name: z.string().optional(),
  overview: z.string().nullish(),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  runtime: z.number().nullish(),
  episode_run_time: z.array(z.number()).nullish(),
  poster_path: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  vote_average: z.number().nullish(),
  genres: z.array(z.object({ id: z.number().int(), name: z.string() })).optional(),
  credits: z
    .object({
      cast: z.array(
        z.object({
          id: z.number().int(),
          name: z.string(),
          character: z.string().optional(),
          profile_path: z.string().nullish(),
        }),
      ),
      crew: z.array(
        z.object({
          id: z.number().int(),
          name: z.string(),
          job: z.string(),
          profile_path: z.string().nullish(),
        }),
      ),
    })
    .optional(),
  created_by: z
    .array(z.object({ id: z.number().int(), name: z.string(), profile_path: z.string().nullish() }))
    .optional(),
  production_companies: z.array(z.object({ name: z.string() })).optional(),
  production_countries: z.array(z.object({ name: z.string() })).optional(),
  vote_count: z.number().optional(),
  status: z.string().optional(),
  last_air_date: z.string().nullish(),
  networks: z.array(z.object({ name: z.string() })).optional(),
  images: z
    .object({
      logos: z.array(
        z.object({ file_path: z.string(), iso_639_1: z.string().nullable().optional() }),
      ),
    })
    .optional(),
  release_dates: z
    .object({
      results: z.array(
        z.object({
          iso_3166_1: z.string(),
          release_dates: z.array(z.object({ certification: z.string() })),
        }),
      ),
    })
    .optional(),
  content_ratings: z
    .object({ results: z.array(z.object({ iso_3166_1: z.string(), rating: z.string() })) })
    .optional(),
});
const search = z.object({ results: z.array(media), total_pages: z.number().int() });
const episode = z.object({
  name: z.string(),
  overview: z.string(),
  still_path: z.string().nullish(),
});
const seasonDetails = z.object({
  id: z.number().int(),
  name: z.string(),
  overview: z.string().nullish(),
  air_date: z.string().nullish(),
  poster_path: z.string().nullish(),
  episodes: z.array(episode.extend({ episode_number: z.number().int() })),
});

export function tmdbImage(path: string | null | undefined, size: "w185" | "w500" | "w1280") {
  return path && /^\/[a-z0-9_.-]+$/i.test(path)
    ? `https://image.tmdb.org/t/p/${size}${path}`
    : null;
}

const route = (type: MediaType) => (type === "MOVIE" ? "movie" : "tv");
const releaseYear = (data: z.infer<typeof media>) =>
  Number((data.release_date ?? data.first_air_date)?.slice(0, 4)) || null;

function runtime(type: MediaType, data: z.infer<typeof media>) {
  if (type === "MOVIE") return data.runtime && data.runtime > 0 ? data.runtime : null;
  const lengths = [...new Set(data.episode_run_time?.filter((value) => value > 0))];
  return lengths.length === 1 ? lengths[0] : null;
}

@Injectable()
export class TmdbService {
  constructor(@Inject(ENVIRONMENT) private readonly environment: Environment) {}

  async search(type: MediaType, q: string, language: Locale, page: number) {
    const result = await this.get(`/search/${route(type)}`, search, {
      query: q,
      language: languages[language],
      page: String(page),
      include_adult: "false",
    });
    return {
      items: result.results.map((item) => ({
        id: item.id,
        title: item.title || item.name || "",
        year: releaseYear(item),
        poster: tmdbImage(item.poster_path, "w500"),
      })),
      totalPages: result.total_pages,
    };
  }

  async details(type: MediaType, id: number) {
    const entries = await Promise.all(
      (Object.keys(languages) as Locale[]).map(async (locale) => ({
        locale,
        data: await this.get(`/${route(type)}/${id}`, media, {
          language: languages[locale],
          append_to_response:
            type === "MOVIE" ? "credits,images,release_dates" : "credits,images,content_ratings",
          include_image_language: "es,en,pt,null",
        }),
      })),
    );
    const es = entries.find(({ locale }) => locale === "es")?.data;
    if (!es) throw new BadGatewayException("TMDB_ERROR");
    return {
      originalTitle: es.original_title || es.original_name || es.title || es.name || "",
      year: releaseYear(es),
      poster: tmdbImage(entries.find(({ data }) => data.poster_path)?.data.poster_path, "w500"),
      backdrop: tmdbImage(
        entries.find(({ data }) => data.backdrop_path)?.data.backdrop_path,
        "w1280",
      ),
      rating: es.vote_average ?? null,
      locales: entries.map(({ locale, data }) => ({
        locale,
        title: data.title || data.name || es.original_title || es.original_name || "",
        overview: data.overview ?? "",
        genres: data.genres ?? [],
        metadata: {
          cast: (data.credits?.cast ?? []).slice(0, 30).map((person) => ({
            id: person.id,
            name: person.name,
            character: person.character ?? "",
            photo: tmdbImage(person.profile_path, "w185"),
          })),
          crew: (data.credits?.crew ?? [])
            .filter(({ job }) => ["Director", "Writer", "Screenplay", "Producer"].includes(job))
            .slice(0, 30)
            .map(({ id, name, job }) => ({ id, name, job })),
          creators: (data.created_by ?? []).map(({ id, name }) => ({ id, name })),
          studios: (data.production_companies ?? []).map(({ name }) => name),
          countries: (data.production_countries ?? []).map(({ name }) => name),
          releaseDate: data.release_date || data.first_air_date || null,
          runtime: runtime(type, data),
          voteCount: data.vote_count ?? null,
          status: data.status ?? null,
          lastAirDate: data.last_air_date ?? null,
          networks: (data.networks ?? []).map(({ name }) => name),
          logo: tmdbImage(
            data.images?.logos.find(({ iso_639_1 }) => iso_639_1 === locale)?.file_path ??
              data.images?.logos.find(({ iso_639_1 }) => iso_639_1 === "en")?.file_path ??
              data.images?.logos[0]?.file_path,
            "w500",
          ),
          certification: this.certification(data, locale),
        },
      })),
    };
  }

  private certification(data: z.infer<typeof media>, locale: Locale) {
    const country = { es: "MX", en: "US", pt: "BR" }[locale];
    for (const code of new Set([country, "US"])) {
      const movie = data.release_dates?.results.find((result) => result.iso_3166_1 === code);
      const show = data.content_ratings?.results.find((result) => result.iso_3166_1 === code);
      const rating =
        show?.rating ||
        movie?.release_dates.find(({ certification }) => certification.length)?.certification;
      if (rating) return { country: code, rating };
    }
    return null;
  }

  async episode(seriesId: number, season: number, number: number) {
    const entries = await Promise.all(
      (Object.keys(languages) as Locale[]).map(async (locale) => {
        const { name, overview, still_path } = await this.get(
          `/tv/${seriesId}/season/${season}/episode/${number}`,
          episode,
          { language: languages[locale] },
        );
        return { locale, title: name, overview, still: tmdbImage(still_path, "w500") };
      }),
    );
    return {
      still: entries.find((item) => item.still)?.still ?? null,
      translations: entries.map(({ locale, title, overview }) => ({ locale, title, overview })),
    };
  }

  async season(seriesId: number, number: number) {
    const entries = await Promise.all(
      (Object.keys(languages) as Locale[]).map(async (locale) => ({
        locale,
        data: await this.get(`/tv/${seriesId}/season/${number}`, seasonDetails, {
          language: languages[locale],
        }),
      })),
    );
    const numbers = [
      ...new Set(entries.flatMap(({ data }) => data.episodes.map((item) => item.episode_number))),
    ];
    return {
      metadata: {
        tmdbId: entries[0]!.data.id,
        locales: entries.map(({ locale, data }) => ({
          locale,
          title: data.name,
          overview: data.overview ?? "",
          airDate: data.air_date ?? null,
          poster: tmdbImage(data.poster_path, "w500"),
        })),
      },
      episodes: numbers.map((number) => {
        const localized = entries.flatMap(({ locale, data }) => {
          const item = data.episodes.find((item) => item.episode_number === number);
          return item ? [{ locale, ...item }] : [];
        });
        const fallback =
          localized.find((item) => item.locale === "en" && item.name.trim())?.name ||
          localized.find((item) => item.name.trim())?.name ||
          "";
        return {
          number,
          still: tmdbImage(localized.find((item) => item.still_path)?.still_path, "w500"),
          translations: localized.map(({ locale, name, overview }) => ({
            locale,
            title: name.trim() || fallback,
            overview,
          })),
        };
      }),
    };
  }

  private async get<T>(path: string, schema: z.ZodType<T>, params: Record<string, string>) {
    const token = this.environment.TMDB_ACCESS_TOKEN;
    if (!token) throw new ServiceUnavailableException("TMDB_NOT_CONFIGURED");
    try {
      const response = await fetch(`${api}${path}?${new URLSearchParams(params)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8_000),
        redirect: "error",
      });
      if (!response.ok) throw new Error("TMDB upstream response");
      return schema.parse(await response.json());
    } catch {
      throw new BadGatewayException("TMDB_ERROR");
    }
  }
}
