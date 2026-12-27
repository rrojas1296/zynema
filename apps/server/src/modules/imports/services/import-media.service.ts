import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type MediaType } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { TmdbService } from "../../metadata/services/tmdb.service.js";
import type { MediaTargetInput } from "../schemas/import.schemas.js";

@Injectable()
export class ImportMediaService {
  constructor(
    private readonly db: PrismaService,
    private readonly tmdb: TmdbService,
  ) {}

  async resolve(input: MediaTargetInput) {
    if (input.mediaId) {
      const existing = await this.db.media.findFirst({
        where: { id: input.mediaId, type: input.type, deleted: false },
        select: { id: true, tmdbId: true },
      });
      if (!existing) throw new NotFoundException("NOT_FOUND");
      return existing;
    }
    if (input.tmdbId) {
      const known = await this.db.media.findUnique({
        where: { type_tmdbId: { type: input.type, tmdbId: input.tmdbId } },
      });
      if (known?.deleted) throw new ConflictException("MEDIA_IN_TRASH");
      if (known) return known;
      const metadata = await this.tmdb.details(input.type, input.tmdbId);
      return this.db
        .$transaction(async (tx) => {
          const media = await tx.media.create({
            data: {
              type: input.type,
              tmdbId: input.tmdbId,
              originalTitle: metadata.originalTitle,
              year: metadata.year,
              rating: metadata.rating,
              poster: metadata.poster,
              backdrop: metadata.backdrop,
              enabled: true,
              translations: {
                create: metadata.locales.map(({ locale, title, overview, metadata }) => ({
                  locale,
                  title,
                  overview,
                  metadata,
                })),
              },
            },
          });
          if (input.genres) await this.setGenres(tx, media.id, input.genres);
          else await this.addTmdbGenres(tx, media.id, input.type, metadata.locales);
          return media;
        })
        .catch(async (error: unknown) => {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            const existing = await this.db.media.findUnique({
              where: { type_tmdbId: { type: input.type, tmdbId: input.tmdbId! } },
            });
            if (existing?.deleted) throw new ConflictException("MEDIA_IN_TRASH");
            if (existing) return existing;
          }
          throw error;
        });
    }
    if (!input.title) throw new NotFoundException("NOT_FOUND");
    const title = input.title;
    return this.db
      .$transaction(async (tx) => {
        const media = await tx.media.create({
          data: {
            id: input.operationId,
            type: input.type,
            originalTitle: title,
            year: input.year,
            enabled: true,
            translations: { create: input.translations ?? [{ locale: "es", title, overview: "" }] },
          },
        });
        if (input.genres) await this.setGenres(tx, media.id, input.genres);
        return media;
      })
      .catch(async (error: unknown) => {
        if (
          !input.operationId ||
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== "P2002"
        )
          throw error;
        const existing = await this.db.media.findUnique({
          where: { id: input.operationId },
          include: { translations: true, genres: true },
        });
        if (!existing) throw error;
        const translations = (values: { locale: string; title: string; overview: string }[]) =>
          JSON.stringify(
            values
              .map(({ locale, title, overview }) => ({ locale, title, overview }))
              .sort((a, b) => a.locale.localeCompare(b.locale)),
          );
        const genres = (ids: string[]) => JSON.stringify([...new Set(ids)].sort());
        if (
          existing.deleted ||
          existing.type !== input.type ||
          existing.originalTitle !== title ||
          existing.year !== (input.year ?? null) ||
          translations(existing.translations) !==
            translations(input.translations ?? [{ locale: "es", title, overview: "" }]) ||
          genres(existing.genres.map((genre) => genre.genreId)) !== genres(input.genres ?? [])
        )
          throw new ConflictException("UPLOAD_TARGET_CONFLICT");
        return existing;
      });
  }

  private async setGenres(tx: Prisma.TransactionClient, id: string, ids: string[]) {
    const genres = await tx.genre.findMany({
      where: { id: { in: ids }, deleted: false },
      select: { id: true },
    });
    if (genres.length !== new Set(ids).size) throw new NotFoundException("NOT_FOUND");
    await tx.mediaGenre.createMany({
      data: genres.map((genre) => ({ mediaId: id, genreId: genre.id })),
    });
  }

  private async addTmdbGenres(
    tx: Prisma.TransactionClient,
    mediaId: string,
    type: MediaType,
    locales: Awaited<ReturnType<TmdbService["details"]>>["locales"],
  ) {
    const genres = new Map<number, { locale: string; name: string }[]>();
    for (const { locale, genres: translated } of locales) {
      for (const genre of translated) {
        const current = genres.get(genre.id) ?? [];
        current.push({ locale, name: genre.name });
        genres.set(genre.id, current);
      }
    }
    for (const [id, translations] of genres) {
      const slug = `tmdb-${type.toLowerCase()}-${id}`;
      const genre = await tx.genre.upsert({
        where: { slug },
        update: {},
        create: { slug, translations: { create: translations } },
      });
      if (!genre.deleted) await tx.mediaGenre.create({ data: { mediaId, genreId: genre.id } });
    }
  }
}
