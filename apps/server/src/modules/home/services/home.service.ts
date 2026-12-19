import { Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { availableEpisode, availableMedia } from "../../catalog/utils/availability.js";
import { titleSearchFilter } from "../../catalog/utils/title-search.js";
import { card, cardSelect, translated } from "../../catalog/projections/catalog.projection.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { CatalogService } from "../../catalog/services/catalog.service.js";
import { recommend } from "../utils/recommendation-score.js";

const peopleMetadata = z.object({
  cast: z.array(z.object({ id: z.number() })).optional(),
  crew: z.array(z.object({ id: z.number() })).optional(),
  creators: z.array(z.object({ id: z.number() })).optional(),
});
const episodeSelect = {
  id: true,
  number: true,
  still: true,
  locales: {
    where: { deleted: false },
    select: { locale: true, title: true, overview: true },
  },
  season: { select: { number: true, mediaId: true } },
} satisfies Prisma.EpisodeSelect;
function homeEpisode(
  episode: Prisma.EpisodeGetPayload<{ select: typeof episodeSelect }>,
  locale: string,
) {
  const text = translated(
    episode.locales.filter((item) => item.title.trim()),
    locale,
  );
  return {
    id: episode.id,
    season: episode.season.number,
    number: episode.number,
    title: text?.title ?? "",
    overview: text?.overview ?? "",
    still: episode.still,
  };
}
type Card = ReturnType<typeof card>;
type Shelf = {
  id: string;
  type: string;
  titleKey: string;
  titleParams?: Record<string, string>;
  items: (Card & { progress?: number; episode?: ReturnType<typeof homeEpisode> })[];
};

@Injectable()
export class HomeService {
  constructor(
    private readonly db: PrismaService,
    private readonly catalog: CatalogService,
  ) {}

  async favorites(userId: string, profileId: string, locale: string, page = 1, limit = 20, q = "") {
    await this.catalog.requireProfile(userId, profileId);
    const title = titleSearchFilter(q);
    if (q && !title) return { items: [], total: 0, page, limit, totalPages: 0 };
    const where: Prisma.FavoriteWhereInput = {
      profileId,
      deleted: false,
      media: {
        AND: [
          availableMedia,
          ...(title
            ? [
                {
                  OR: [
                    { searchTitle: title },
                    { translations: { some: { deleted: false, searchTitle: title } } },
                  ],
                },
              ]
            : []),
        ],
      },
    };
    const [favorites, total] = await this.db.$transaction([
      this.db.favorite.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: { media: { select: cardSelect } },
      }),
      this.db.favorite.count({ where }),
    ]);
    return {
      items: favorites.map(({ media }) => card(media, locale)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async setFavorite(userId: string, profileId: string, mediaId: string, active: boolean) {
    await this.catalog.requireProfile(userId, profileId);
    const media = await this.db.media.findFirst({
      where: { id: mediaId, ...availableMedia },
      select: { id: true },
    });
    if (!media) throw new NotFoundException("NOT_FOUND");
    const key = { profileId, mediaId };
    const state = { deleted: !active, deletedAt: active ? null : new Date() };
    if (active)
      await this.db.favorite.upsert({
        where: { profileId_mediaId: key },
        create: { ...key, ...state },
        update: state,
      });
    else await this.db.favorite.updateMany({ where: key, data: state });
    return { favorite: active };
  }

  async home(userId: string, profileId: string, locale: string) {
    await this.catalog.requireProfile(userId, profileId);
    const [media, favoriteItems, progress, newEpisodes] = await Promise.all([
      this.db.media.findMany({
        where: availableMedia,
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        take: 150,
        select: {
          ...cardSelect,
          createdAt: true,
          featured: true,
          translations: {
            ...cardSelect.translations,
            select: { ...cardSelect.translations.select, metadata: true },
          },
          genres: {
            where: { deleted: false, genre: { deleted: false } },
            select: { genreId: true },
          },
          _count: {
            select: {
              progress: {
                where: { deleted: false, profile: { deleted: false }, position: { gte: 60 } },
              },
            },
          },
        },
      }),
      this.db.favorite.findMany({
        where: { profileId, deleted: false, media: availableMedia },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        select: { mediaId: true },
      }),
      this.db.watchProgress.findMany({
        where: {
          profileId,
          deleted: false,
          OR: [
            { media: availableMedia },
            { episode: { ...availableEpisode, season: { deleted: false, media: availableMedia } } },
          ],
        },
        orderBy: { updatedAt: "desc" },
        select: {
          position: true,
          duration: true,
          completed: true,
          updatedAt: true,
          mediaId: true,
          episode: { select: episodeSelect },
        },
      }),
      this.db.episode.findMany({
        where: { ...availableEpisode, season: { deleted: false, media: availableMedia } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: 30,
        select: {
          ...episodeSelect,
          season: { select: { ...episodeSelect.season.select, media: { select: cardSelect } } },
        },
      }),
    ]);
    const signalIds = [
      ...new Set([
        ...favoriteItems.map(({ mediaId }) => mediaId),
        ...progress.map((entry) => entry.mediaId ?? entry.episode?.season.mediaId ?? ""),
      ]),
    ].filter((id) => id && !media.some((item) => item.id === id));
    const extraSignals = signalIds.length
      ? await this.db.media.findMany({
          where: { ...availableMedia, id: { in: signalIds } },
          select: {
            ...cardSelect,
            createdAt: true,
            featured: true,
            translations: {
              ...cardSelect.translations,
              select: { ...cardSelect.translations.select, metadata: true },
            },
            genres: {
              where: { deleted: false, genre: { deleted: false } },
              select: { genreId: true },
            },
            _count: {
              select: {
                progress: {
                  where: { deleted: false, profile: { deleted: false }, position: { gte: 60 } },
                },
              },
            },
          },
        })
      : [];
    const allTitles = [...media, ...extraSignals].map(
      ({ _count, genres, createdAt, featured, ...item }) => {
        const parsed = peopleMetadata.safeParse(
          item.translations.find(({ locale }) => locale === "en")?.metadata,
        );
        const people = parsed.success
          ? [
              ...new Set(
                Object.values(parsed.data).flatMap(
                  (group) => group?.map(({ id }) => id).filter((id) => id > 0) ?? [],
                ),
              ),
            ]
          : [];
        return {
          data: card(item, locale),
          id: item.id,
          genres: genres.map(({ genreId }) => genreId),
          people,
          rating: item.rating,
          views: _count.progress,
          createdAt,
          featured,
        };
      },
    );
    const candidates = allTitles.slice(0, media.length);
    const index = new Map(allTitles.map((entry) => [entry.id, entry]));
    const history = progress.flatMap((entry) => {
      const title = index.get(entry.mediaId ?? entry.episode?.season.mediaId ?? "");
      if (!title || (!entry.completed && entry.position < 60)) return [];
      const age = Math.exp(-(Date.now() - entry.updatedAt.getTime()) / 15_552_000_000);
      return [
        {
          title,
          strength:
            (entry.completed ? 1 : Math.min(0.85, entry.position / Math.max(1, entry.duration))) *
            age,
          completed: entry.completed && title.data.type === "MOVIE",
        },
      ];
    });
    for (const favorite of favoriteItems) {
      const title = index.get(favorite.mediaId);
      if (title) history.push({ title, strength: 1, completed: false });
    }
    const resume = progress.flatMap((entry) => {
      const title = index.get(entry.mediaId ?? entry.episode?.season.mediaId ?? "");
      return title && !entry.completed && entry.position > 0 && entry.duration > 0
        ? [
            {
              ...title.data,
              progress: entry.position / entry.duration,
              ...(entry.episode ? { episode: homeEpisode(entry.episode, locale) } : {}),
            },
          ]
        : [];
    });
    const unique = <T extends Card>(entries: T[]) =>
      [...new Map([...entries].reverse().map((item) => [item.id, item])).values()]
        .reverse()
        .slice(0, 12);
    const byRating = [...candidates].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    const byViews = [...candidates]
      .filter((title) => title.views > 0)
      .sort((a, b) => b.views - a.views);
    const recommended = recommend(candidates, history, 12);
    const sections: Shelf[] = [
      ["resume", unique(resume)],
      ["recommended", recommended.map(({ data }) => data)],
      [
        "recentMovies",
        candidates.filter(({ data }) => data.type === "MOVIE").map(({ data }) => data),
      ],
      [
        "recentSeries",
        candidates.filter(({ data }) => data.type === "SERIES").map(({ data }) => data),
      ],
      [
        "newEpisodes",
        newEpisodes.map((episode) => ({
          ...card(episode.season.media, locale),
          episode: homeEpisode(episode, locale),
        })),
      ],
      [
        "popularMovies",
        byViews.filter(({ data }) => data.type === "MOVIE").map(({ data }) => data),
      ],
      [
        "popularSeries",
        byViews.filter(({ data }) => data.type === "SERIES").map(({ data }) => data),
      ],
      ["rated", byRating.filter(({ rating }) => rating !== null).map(({ data }) => data)],
      [
        "favorites",
        favoriteItems.flatMap(({ mediaId }) => {
          const item = index.get(mediaId);
          return item ? [item.data] : [];
        }),
      ],
    ].map(([id, items]) => ({
      id: String(id),
      type: String(id),
      titleKey: `home.${String(id)}`,
      items: Array.isArray(items) ? items.slice(0, 12) : [],
    }));
    const genreIds = [...new Set(candidates.flatMap(({ genres }) => genres))].slice(0, 5);
    const genres = await this.db.genre.findMany({
      where: { id: { in: genreIds }, deleted: false },
      select: { id: true, slug: true, translations: { where: { deleted: false } } },
    });
    for (const genre of genres) {
      const name =
        genre.translations.find((item) => item.locale === locale)?.name ??
        genre.translations[0]?.name ??
        genre.slug;
      sections.push({
        id: genre.id,
        type: "genre",
        titleKey: "home.genre",
        titleParams: { name },
        items: candidates
          .filter((item) => item.genres.includes(genre.id))
          .slice(0, 12)
          .map(({ data }) => data),
      });
    }
    const featured = candidates.filter((item) => item.featured).slice(0, 5);
    return {
      featured: (featured.length ? featured : recommended.slice(0, 5)).map(({ data }) => data),
      sections: sections.filter(({ items }) => items.length),
    };
  }
}
