import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { parse } from "../../../common/utils/validation.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import { genreSelect } from "../projections/catalog.projection.js";

const name = z.string().trim().min(1).max(100);
const translation = z.object({ es: name, en: name, pt: name });
const input = translation.extend({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(100),
});

const genreInput = (data: z.infer<typeof translation>) =>
  (["es", "en", "pt"] as const).map((locale) => ({ locale, name: data[locale] }));

@ApiTags("admin genres")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("admin/genres")
export class AdminGenresController {
  constructor(private readonly db: PrismaService) {}

  @DocumentedQuery(paginationSchema)
  @Get()
  async list(@Query() raw: unknown) {
    const { q, page, limit } = parse(paginationSchema, raw);
    const where = {
      deleted: false,
      translations: {
        some: { deleted: false, name: { contains: q, mode: "insensitive" as const } },
      },
    };
    const [items, total] = await this.db.$transaction([
      this.db.genre.findMany({
        where,
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { slug: "asc" },
        select: genreSelect,
      }),
      this.db.genre.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  @Get(":id")
  async get(@Param("id") raw: string) {
    const item = await this.db.genre.findFirst({
      where: { id: parse(z.uuid(), raw), deleted: false },
      select: genreSelect,
    });
    if (!item) throw new NotFoundException("NOT_FOUND");
    return item;
  }

  @DocumentedBody(input)
  @Post()
  async create(@Body() body: unknown) {
    const data = parse(input, body);
    try {
      return await this.db.genre.create({
        data: { slug: data.slug, translations: { create: genreInput(data) } },
        select: genreSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
        throw new ConflictException("GENRE_EXISTS");
      throw error;
    }
  }

  @DocumentedBody(translation)
  @Patch(":id")
  async edit(@Param("id") raw: string, @Body() body: unknown) {
    const id = parse(z.uuid(), raw);
    const values = parse(translation, body);
    const genre = await this.get(id);
    await this.db.$transaction(
      genreInput(values).map((item) =>
        this.db.genreTranslation.upsert({
          where: { genreId_locale: { genreId: genre.id, locale: item.locale } },
          create: { genreId: genre.id, ...item },
          update: { name: item.name, deleted: false, deletedAt: null },
        }),
      ),
    );
    return this.get(id);
  }
}
