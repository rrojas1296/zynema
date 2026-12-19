import { Injectable, NotFoundException } from "@nestjs/common";
import type { z } from "zod";
import type { MediaType, Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { availableEpisode, availableMedia } from "../utils/availability.js";
import { titleSearchFilter } from "../utils/title-search.js";
import {
  card,
  cardSelect,
  genreSelect,
  seasonsSelect,
  translated,
} from "../projections/catalog.projection.js";
import type { catalogSchema, detailsSchema } from "../schemas/catalog.schemas.js";

type Browse = z.infer<typeof catalogSchema>;
const ordering = {
  title: [{ originalTitle: "asc" }, { id: "asc" }],
  rating: [{ rating: { sort: "desc", nulls: "last" } }, { id: "asc" }],
  recent: [{ createdAt: "desc" }, { id: "asc" }],
} satisfies Record<string, Prisma.MediaOrderByWithRelationInput[]>;

@Injectable()
export class CatalogService {
  constructor(private readonly db: PrismaService) {}

  async requireProfile(userId: string, profileId: string) {
    const profile = await this.db.profile.findFirst({
      where: { id: profileId, userId, deleted: false },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException("PROFILE_NOT_FOUND");
    return profile.id;
  }

  async list(input: Browse) {
    const creditIds = input.q ? await this.matchCredits(input.q) : [];
    const where = this.filters(input, creditIds);
    const [items, total] = await this.db.$transaction([
      this.db.media.findMany({
        where,
        orderBy: ordering[input.sort],
        take: input.limit,
        skip: (input.page - 1) * input.limit,
        select: cardSelect,
      }),
      this.db.media.count({ where }),
    ]);
    return {
      items: items.map((item) => card(item, input.locale)),
      total,
      page: input.page,
      limit: input.limit,
      totalPages: Math.ceil(total / input.limit),
    };
  }

  async details(userId: string, id: string, type: MediaType, input: z.infer<typeof detailsSchema>) {
    const profileId = input.profileId
      ? await this.requireProfile(userId, input.profileId)
      : undefined;
    const media = await this.db.media.findFirst({
      where: { AND: [availableMedia, { id, type }] },
      select: {
        ...cardSelect,
        translations: {
          where: { deleted: false },
          select: { locale: true, title: true, overview: true, metadata: true },
        },
        genres: {
          where: { deleted: false, genre: { deleted: false } },
          select: { genre: { select: genreSelect } },
        },
        seasons: seasonsSelect,
        favorites: { where: { profileId: profileId ?? id, deleted: false }, select: { id: true } },
      },
    });
    if (!media) throw new NotFoundException("NOT_FOUND");
    const { genres, seasons, favorites, translations, ...data } = media;
    const [progress, related] = await Promise.all([
      profileId
        ? this.db.watchProgress.findMany({
            where: {
              profileId,
              deleted: false,
              OR: [
                { mediaId: id },
                {
                  episodeId: {
                    in: seasons.flatMap((season) => season.episodes.map((episode) => episode.id)),
                  },
                },
              ],
            },
            orderBy: { updatedAt: "desc" },
            select: { episodeId: true, position: true, duration: true, completed: true },
          })
        : [],
      this.db.media.findMany({
        where: {
          AND: [
            availableMedia,
            {
              id: { not: id },
              genres: {
                some: { deleted: false, genreId: { in: genres.map(({ genre }) => genre.id) } },
              },
            },
          ],
        },
        orderBy: ordering.rating,
        take: 8,
        select: cardSelect,
      }),
    ]);
    return {
      ...card({ ...data, translations }, input.locale),
      metadata: translated(translations, input.locale)?.metadata ?? null,
      favorite: Boolean(profileId && favorites.length),
      progress,
      related: related.map((entry) => card(entry, input.locale)),
      genres: genres.map(({ genre }) => ({
        id: genre.id,
        name: translated(genre.translations, input.locale)?.name ?? genre.slug,
      })),
      seasons: seasons.map((season) => ({
        ...season,
        episodes: season.episodes.map(({ locales, ...episode }) => {
          const local = translated(locales, input.locale);
          return { ...episode, title: local?.title ?? "", overview: local?.overview ?? "" };
        }),
      })),
    };
  }

  async genres(locale: string) {
    const entries = await this.db.genre.findMany({
      where: { deleted: false, media: { some: { deleted: false, media: availableMedia } } },
      select: genreSelect,
      orderBy: { slug: "asc" },
    });
    return entries.map((entry) => ({
      id: entry.id,
      name: translated(entry.translations, locale)?.name ?? entry.slug,
    }));
  }

  private async matchCredits(query: string) {
    const needle = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    const matches = await this.db.$queryRaw<{ mediaId: string }[]>`
      SELECT DISTINCT mt."mediaId" FROM "MediaTranslation" mt
      WHERE NOT mt."deleted" AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(
          COALESCE(mt."metadata"->'cast', '[]'::jsonb)
          || COALESCE(mt."metadata"->'crew', '[]'::jsonb)
          || COALESCE(mt."metadata"->'creators', '[]'::jsonb)
        ) AS credits(value)
        WHERE credits.value->>'name' ILIKE ${needle}
      )
      ORDER BY mt."mediaId" LIMIT 2000
    `;
    return matches.map(({ mediaId }) => mediaId);
  }

  private filters(query: Browse, creditIds: string[]): Prisma.MediaWhereInput {
    const text = { contains: query.q, mode: "insensitive" as const };
    const title = titleSearchFilter(query.q ?? "");
    return {
      AND: [
        availableMedia,
        { type: query.type, year: query.year },
        ...(query.genre
          ? [
              {
                genres: {
                  some: { genreId: query.genre, deleted: false, genre: { deleted: false } },
                },
              },
            ]
          : []),
        ...(query.q
          ? [
              {
                OR: [
                  ...(creditIds.length ? [{ id: { in: creditIds } }] : []),
                  ...(title
                    ? [
                        { searchTitle: title },
                        { translations: { some: { deleted: false, searchTitle: title } } },
                        {
                          seasons: {
                            some: {
                              deleted: false,
                              episodes: {
                                some: {
                                  ...availableEpisode,
                                  locales: { some: { deleted: false, searchTitle: title } },
                                },
                              },
                            },
                          },
                        },
                      ]
                    : []),
                  {
                    genres: {
                      some: {
                        deleted: false,
                        genre: {
                          deleted: false,
                          translations: { some: { deleted: false, name: text } },
                        },
                      },
                    },
                  },
                  ...(/^\d{4}$/.test(query.q) ? [{ year: Number(query.q) }] : []),
                ],
              },
            ]
          : []),
      ],
    };
  }
}
