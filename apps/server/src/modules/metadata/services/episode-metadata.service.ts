import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { TmdbService } from "./tmdb.service.js";

type SeasonDetails = Awaited<ReturnType<TmdbService["season"]>>;
type EpisodeDetails = SeasonDetails["episodes"][number];

@Injectable()
export class EpisodeMetadataService {
  constructor(
    private readonly db: PrismaService,
    private readonly tmdb: TmdbService,
  ) {}

  async resolve(mediaId: string, season: number, number: number, title?: string) {
    const media = await this.db.media.findFirst({
      where: { id: mediaId, type: "SERIES", deleted: false },
      select: { tmdbId: true },
    });
    if (!media) throw new NotFoundException("NOT_FOUND");
    const existing = await this.db.episode.findFirst({
      where: { number, season: { mediaId, number: season } },
      select: { deleted: true, season: { select: { deleted: true } } },
    });
    if (existing?.deleted || existing?.season.deleted)
      throw new ConflictException("MEDIA_IN_TRASH");
    const details = media.tmdbId ? await this.tmdb.season(media.tmdbId, season) : undefined;
    const episode = details?.episodes.find((item) => item.number === number);
    if (details && !episode) throw new NotFoundException("NOT_FOUND");
    return this.persist(mediaId, season, number, details?.metadata, episode, title);
  }

  async refresh(mediaId: string) {
    const media = await this.db.media.findFirst({
      where: { id: mediaId, type: "SERIES", deleted: false },
      select: {
        tmdbId: true,
        seasons: {
          where: { deleted: false },
          select: {
            number: true,
            episodes: { where: { deleted: false }, select: { number: true } },
          },
        },
      },
    });
    if (!media?.tmdbId) throw new NotFoundException("NOT_FOUND");
    // Fetch each season once, outside transactions; never resurrect removed episodes.
    for (const season of media.seasons) {
      const details = await this.tmdb.season(media.tmdbId, season.number);
      for (const { number } of season.episodes) {
        const episode = details.episodes.find((item) => item.number === number);
        // Preserve manually numbered/removed TMDB episodes without blocking the remaining refresh.
        if (!episode) continue;
        await this.persist(mediaId, season.number, number, details.metadata, episode);
      }
    }
  }

  private async persist(
    mediaId: string,
    season: number,
    number: number,
    metadata?: SeasonDetails["metadata"],
    details?: EpisodeDetails,
    title?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      // Serialize with soft deletion so no child is created under a trashed series.
      const media = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Media"
        WHERE "id" = ${mediaId}::uuid AND "type" = 'SERIES' AND NOT "deleted"
        FOR UPDATE
      `;
      if (!media.length) throw new NotFoundException("NOT_FOUND");
      const parent = await tx.season.upsert({
        where: { mediaId_number: { mediaId, number: season } },
        update: metadata ? { metadata } : {},
        create: { mediaId, number: season, metadata },
      });
      if (parent.deleted) throw new ConflictException("MEDIA_IN_TRASH");
      const episode = await tx.episode.upsert({
        where: { seasonId_number: { seasonId: parent.id, number } },
        update: details ? { still: details.still } : {},
        create: {
          seasonId: parent.id,
          number,
          still: details?.still,
          locales:
            !details && title ? { create: { locale: "es", title, overview: "" } } : undefined,
        },
        select: { id: true, deleted: true },
      });
      if (episode.deleted) throw new ConflictException("MEDIA_IN_TRASH");
      for (const translation of details?.translations ?? []) {
        await tx.episodeTranslation.upsert({
          where: { episodeId_locale: { episodeId: episode.id, locale: translation.locale } },
          create: { episodeId: episode.id, ...translation },
          update: { ...translation, deleted: false, deletedAt: null },
        });
      }
      return { id: episode.id };
    });
  }
}
