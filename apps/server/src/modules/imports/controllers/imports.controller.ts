import { DocumentedBody, DocumentedQuery } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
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
import { importSchema, mediaTargetSchema } from "../schemas/import.schemas.js";
import { ImportMediaService } from "../services/import-media.service.js";
import { ImportsService } from "../services/imports.service.js";

@ApiTags("imports")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("imports")
export class ImportsController {
  constructor(
    private readonly imports: ImportsService,
    private readonly db: PrismaService,
    private readonly media: ImportMediaService,
  ) {}

  @DocumentedBody(mediaTargetSchema)
  @Post("target")
  async resolveTarget(@Body() body: unknown) {
    const target = await this.media.resolve(parse(mediaTargetSchema, body));
    return { id: target.id };
  }

  @DocumentedBody(importSchema)
  @Post()
  run(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.imports.run(principal.account.id, parse(importSchema, body));
  }

  @DocumentedQuery(paginationSchema)
  @Get()
  async list(@Query() query: unknown) {
    const { page, limit, q } = parse(paginationSchema, query);
    const where = {
      deleted: false,
      items: { some: { deleted: false, key: { contains: q, mode: "insensitive" as const } } },
    };
    const [items, total] = await this.db.$transaction([
      this.db.importJob.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          createdAt: true,
          status: true,
          type: true,
          _count: { select: { items: { where: { deleted: false } } } },
        },
      }),
      this.db.importJob.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @Get(":id")
  async details(@Param("id") id: string) {
    const job = await this.db.importJob.findFirst({
      where: { id: parse(z.uuid(), id), deleted: false },
      include: {
        items: { where: { deleted: false }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      },
    });
    if (!job) throw new NotFoundException("NOT_FOUND");
    return job;
  }
}
