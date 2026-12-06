import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { parse } from "../../../common/utils/validation.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { UsersService } from "../../users/services/users.service.js";

const settings = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable(),
  logo: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .nullable(),
});
const resource = z.enum(["media", "users", "storage"]);

@ApiTags("admin operations")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("admin")
export class OperationsController {
  constructor(
    private readonly db: PrismaService,
    private readonly users: UsersService,
  ) {}

  @DocumentedQuery(
    paginationSchema.extend({
      userId: z.uuid().optional(),
      action: z.string().trim().max(100).optional(),
    }),
  )
  @Get("activity")
  async activity(@Query() raw: unknown) {
    const { page, limit, q, userId, action } = parse(
      paginationSchema.extend({
        userId: z.uuid().optional(),
        action: z.string().trim().max(100).optional(),
      }),
      raw,
    );
    const actors = q
      ? await this.db.user.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          },
          select: { id: true },
        })
      : [];
    const where = {
      deleted: false,
      userId,
      action: action || undefined,
      OR: [
        { action: { contains: q, mode: "insensitive" as const } },
        { userId: { in: actors.map(({ id }) => id) } },
      ],
    };
    const [items, total] = await this.db.$transaction([
      this.db.activityLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: (page - 1) * limit,
      }),
      this.db.activityLog.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @DocumentedQuery(paginationSchema)
  @Get("processing")
  async processing(@Query() raw: unknown) {
    const { page, limit, q } = parse(paginationSchema, raw);
    const where = {
      deleted: false,
      originalName: { contains: q, mode: "insensitive" as const },
      storage: { deleted: false },
    };
    const [items, total] = await this.db.$transaction([
      this.db.mediaFile.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: (page - 1) * limit,
        select: {
          id: true,
          originalName: true,
          status: true,
          size: true,
          inspection: true,
          updatedAt: true,
        },
      }),
      this.db.mediaFile.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @DocumentedQuery(
    paginationSchema.extend({
      mediaType: z.enum(["MOVIE", "SERIES"]).optional(),
      genreId: z.uuid().optional(),
      role: z.enum(["ADMIN", "USER"]).optional(),
      storageType: z.enum(["LOCAL", "AMAZON_S3", "BACKBLAZE_B2"]).optional(),
    }),
  )
  @Get("trash/:resource")
  async trash(
    @Req() { principal }: AuthenticatedRequest,
    @Param("resource") type: string,
    @Query() raw: unknown,
  ) {
    const kind = parse(resource, type);
    const { page, limit, q, mediaType, genreId, role, storageType } = parse(
      paginationSchema.extend({
        mediaType: z.enum(["MOVIE", "SERIES"]).optional(),
        genreId: z.uuid().optional(),
        role: z.enum(["ADMIN", "USER"]).optional(),
        storageType: z.enum(["LOCAL", "AMAZON_S3", "BACKBLAZE_B2"]).optional(),
      }),
      raw,
    );
    if (kind === "users") {
      const listing = await this.users.list(principal.account, { page, limit, q, role }, true);
      return {
        ...listing,
        items: listing.items.map(({ id, name, deletedAt }) => ({ id, name, deletedAt })),
      };
    }
    const text = { contains: q, mode: "insensitive" as const };
    const paging = {
      orderBy: [{ deletedAt: "desc" as const }, { id: "asc" as const }],
      take: limit,
      skip: (page - 1) * limit,
    };
    if (kind === "media") {
      const where = {
        deleted: true,
        type: mediaType,
        genres: genreId ? { some: { genreId, deleted: false } } : undefined,
        OR: [
          { originalTitle: text },
          { translations: { some: { deleted: false, title: text } } },
          { genres: { some: { genre: { translations: { some: { name: text } } } } } },
        ],
      };
      const [items, total] = await this.db.$transaction([
        this.db.media.findMany({
          ...paging,
          where,
          select: { id: true, originalTitle: true, deletedAt: true },
        }),
        this.db.media.count({ where }),
      ]);
      return {
        items: items.map(({ id, originalTitle, deletedAt }) => ({
          id,
          name: originalTitle,
          deletedAt,
        })),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    }
    const where = { deleted: true, name: text, type: storageType };
    const [items, total] = await this.db.$transaction([
      this.db.storage.findMany({
        ...paging,
        where,
        select: { id: true, name: true, deletedAt: true },
      }),
      this.db.storage.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @Post("trash/:resource/:id/restore")
  async restore(
    @Req() { principal }: AuthenticatedRequest,
    @Param("resource") type: string,
    @Param("id") key: string,
  ) {
    const id = parse(z.uuid(), key);
    const kind = parse(resource, type);
    if (kind === "users") {
      await this.users.restore(principal.account, id);
      return { restored: true };
    }
    const data = { deleted: false, deletedAt: null };
    const where = { id, deleted: true };
    const result =
      kind === "media"
        ? await this.db.media.updateMany({ where, data })
        : await this.db.storage.updateMany({ where, data });
    if (!result.count) throw new NotFoundException("NOT_FOUND");
    return { restored: true };
  }

  @DocumentedBody(settings)
  @Patch("settings")
  @Roles("ROOT")
  changeSettings(@Body() body: unknown) {
    return this.db.serverSettings.update({
      where: { singleton: true, deleted: false },
      data: parse(settings, body),
      select: { id: true, name: true, description: true, logo: true },
    });
  }
}
