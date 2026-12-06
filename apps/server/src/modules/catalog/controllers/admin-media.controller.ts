import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import { TmdbService } from "../../metadata/services/tmdb.service.js";
import { EpisodeMetadataService } from "../../metadata/services/episode-metadata.service.js";
import { availableEpisode, availableMedia, readyFile } from "../utils/availability.js";

const lookup = paginationSchema.extend({
  type: z.enum(["MOVIE", "SERIES"]).optional(),
  enabled: z.stringbool().optional(),
  availability: z.enum(["available", "unavailable"]).optional(),
});
const secureImage = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .nullable()
  .optional();
const edit = z.object({
  originalTitle: z.string().trim().min(1).max(300).optional(),
  enabled: z.boolean().optional(),
  featured: z.boolean().optional(),
  poster: secureImage,
  backdrop: secureImage,
  year: z.number().int().min(1870).max(2200).nullable().optional(),
});
const person = z.object({
  id: z.number().int().default(0),
  name: z.string().trim().min(1).max(200),
});
const creditsSchema = z.object({
  locale: z.enum(["es", "en", "pt"]),
  cast: z
    .array(person.extend({ character: z.string().trim().max(200).default(""), photo: secureImage }))
    .max(100),
  crew: z.array(person.extend({ job: z.string().trim().min(1).max(100) })).max(100),
  creators: z.array(person).max(100),
});
const draft = z.object({
  type: z.enum(["MOVIE", "SERIES"]),
  title: z.string().trim().min(1).max(300),
  overview: z.string().trim().max(10_000).default(""),
  year: z.number().int().min(1870).max(2200).optional(),
});
const episodeSchema = z.object({
  season: z.number().int().min(0).max(999),
  episode: z.number().int().min(1).max(9999),
  title: z.string().trim().min(1).max(300),
});

@ApiTags("admin media")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("admin/media")
export class AdminMediaController {
  constructor(
    private readonly db: PrismaService,
    private readonly tmdb: TmdbService,
    private readonly episodes: EpisodeMetadataService,
  ) {}

  @DocumentedQuery(lookup)
  @Get()
  async list(@Query() query: unknown) {
    const { page, limit, q, type, enabled, availability } = parse(lookup, query);
    const where = {
      deleted: false,
      type,
      enabled,
      OR: [
        { originalTitle: { contains: q, mode: "insensitive" as const } },
        {
          translations: {
            some: { deleted: false, title: { contains: q, mode: "insensitive" as const } },
          },
        },
        {
          genres: {
            some: {
              deleted: false,
              genre: {
                deleted: false,
                translations: {
                  some: { deleted: false, name: { contains: q, mode: "insensitive" as const } },
                },
              },
            },
          },
        },
      ],
      AND:
        availability === "available"
          ? [availableMedia]
          : availability === "unavailable"
            ? [{ NOT: availableMedia }]
            : [],
    };
    const [items, total] = await this.db.$transaction([
      this.db.media.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          type: true,
          originalTitle: true,
          year: true,
          enabled: true,
          featured: true,
          tmdbId: true,
          poster: true,
          _count: { select: { files: { where: readyFile } } },
          seasons: {
            where: { deleted: false },
            select: { _count: { select: { episodes: { where: availableEpisode } } } },
          },
        },
      }),
      this.db.media.count({ where }),
    ]);
    return {
      items: items.map(({ _count, seasons, ...media }) => ({
        ...media,
        available:
          media.enabled &&
          (media.type === "MOVIE"
            ? _count.files > 0
            : seasons.some((season) => season._count.episodes > 0)),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  @Get(":id")
  async details(@Param("id") id: string) {
    const media = await this.db.media.findFirst({
      where: { id: parse(z.uuid(), id), deleted: false },
      include: {
        translations: { where: { deleted: false } },
        genres: { where: { deleted: false, genre: { deleted: false } }, select: { genreId: true } },
        files: { where: { deleted: false, storage: { deleted: false } } },
        seasons: {
          where: { deleted: false },
          orderBy: { number: "asc" },
          include: {
            episodes: {
              where: { deleted: false },
              orderBy: { number: "asc" },
              include: {
                files: { where: { deleted: false, storage: { deleted: false } } },
                locales: { where: { deleted: false } },
              },
            },
          },
        },
      },
    });
    if (!media) throw new NotFoundException("NOT_FOUND");
    return media;
  }

  @DocumentedBody(draft)
  @Post()
  create(@Body() body: unknown) {
    const { type, title, overview, year } = parse(draft, body);
    return this.db.media.create({
      data: {
        type,
        originalTitle: title,
        year,
        enabled: true,
        translations: { create: { locale: "es", title, overview } },
      },
      select: { id: true },
    });
  }

  @DocumentedBody(episodeSchema)
  @Post(":id/episodes")
  addEpisode(@Param("id") raw: string, @Body() body: unknown) {
    const id = parse(z.uuid(), raw);
    const input = parse(episodeSchema, body);
    return this.episodes.resolve(id, input.season, input.episode, input.title);
  }

  @DocumentedBody(edit)
  @Patch(":id")
  async edit(@Param("id") id: string, @Body() body: unknown) {
    const [media] = await this.db.media.updateManyAndReturn({
      where: { id: parse(z.uuid(), id), deleted: false },
      data: parse(edit, body),
    });
    if (!media) throw new NotFoundException("NOT_FOUND");
    return media;
  }

  @Post(":id/metadata/refresh")
  async refresh(@Param("id") raw: string) {
    const id = parse(z.uuid(), raw);
    const media = await this.db.media.findFirst({
      where: { id, deleted: false },
      select: { tmdbId: true, type: true },
    });
    if (!media?.tmdbId) throw new NotFoundException("NOT_FOUND");
    const refreshed = await this.tmdb.details(media.type, media.tmdbId);
    await this.db.$transaction(async (tx) => {
      const result = await tx.media.updateMany({
        where: { id, deleted: false },
        data: {
          originalTitle: refreshed.originalTitle,
          year: refreshed.year,
          poster: refreshed.poster,
          backdrop: refreshed.backdrop,
          rating: refreshed.rating,
        },
      });
      if (!result.count) throw new NotFoundException("NOT_FOUND");
      for (const { locale, title, overview, metadata } of refreshed.locales) {
        await tx.mediaTranslation.upsert({
          where: { mediaId_locale: { mediaId: id, locale } },
          create: { mediaId: id, locale, title, overview, metadata },
          update: { title, overview, metadata, deleted: false, deletedAt: null },
        });
      }
    });
    if (media.type === "SERIES") await this.episodes.refresh(id);
    return { refreshed: true };
  }

  @DocumentedBody(creditsSchema)
  @Patch(":id/credits")
  async editCredits(@Param("id") raw: string, @Body() body: unknown) {
    const id = parse(z.uuid(), raw);
    const { locale, ...credits } = parse(creditsSchema, body);
    return this.db.$transaction(async (tx) => {
      const found = await tx.$queryRaw<
        { id: string }[]
      >`SELECT "id" FROM "Media" WHERE "id" = ${id}::uuid AND NOT "deleted" FOR UPDATE`;
      if (!found.length) throw new NotFoundException("NOT_FOUND");
      const translation = await tx.mediaTranslation.findUnique({
        where: { mediaId_locale: { mediaId: id, locale } },
      });
      if (!translation || translation.deleted) throw new NotFoundException("NOT_FOUND");
      const existing = z.record(z.string(), z.json()).safeParse(translation.metadata);
      await tx.mediaTranslation.update({
        where: { id: translation.id },
        data: { metadata: { ...(existing.success ? existing.data : {}), ...credits } },
      });
      return { updated: true };
    });
  }

  @DocumentedBody(z.object({ ids: z.array(z.uuid()).max(100) }))
  @Patch(":id/genres")
  async editGenres(@Param("id") raw: string, @Body() body: unknown) {
    const id = parse(z.uuid(), raw);
    const { ids } = parse(z.object({ ids: z.array(z.uuid()).max(100) }), body);
    await this.db.$transaction(async (tx) => {
      const found = await tx.$queryRaw<
        { id: string }[]
      >`SELECT "id" FROM "Media" WHERE "id" = ${id}::uuid AND NOT "deleted" FOR UPDATE`;
      if (!found.length) throw new NotFoundException("NOT_FOUND");
      const genres = await tx.genre.findMany({
        where: { id: { in: ids }, deleted: false },
        select: { id: true },
      });
      if (genres.length !== new Set(ids).size) throw new NotFoundException("NOT_FOUND");
      await tx.mediaGenre.updateMany({
        where: { mediaId: id, genreId: { notIn: ids }, deleted: false },
        data: { deleted: true, deletedAt: new Date() },
      });
      for (const { id: genreId } of genres) {
        const key = { mediaId: id, genreId };
        await tx.mediaGenre.upsert({
          where: { mediaId_genreId: key },
          create: key,
          update: { deleted: false, deletedAt: null },
        });
      }
    });
    return { updated: true };
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@Param("id") id: string) {
    const result = await this.db.media.updateMany({
      where: { id: parse(z.uuid(), id), deleted: false },
      data: { deleted: true, deletedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException("NOT_FOUND");
  }
}
