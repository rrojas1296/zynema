import { DocumentedQuery } from "../../../common/decorators/openapi.js";
import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import { TmdbService } from "../services/tmdb.service.js";

const input = z.object({
  q: z.string().trim().min(2).max(120),
  type: z.enum(["MOVIE", "SERIES"]),
  locale: z.enum(["es", "en", "pt"]).default("es"),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

const seasonInput = z.object({
  tmdbId: z.coerce.number().int().positive(),
  season: z.coerce.number().int().min(0).max(999),
});

@ApiTags("metadata")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("admin/tmdb")
export class MetadataController {
  constructor(private readonly tmdb: TmdbService) {}

  @DocumentedQuery(seasonInput)
  @Get("season")
  season(@Query() query: unknown) {
    const { tmdbId, season } = parse(seasonInput, query);
    return this.tmdb.season(tmdbId, season);
  }

  @DocumentedQuery(input)
  @Get("search")
  search(@Query() query: unknown) {
    const { type, q, locale, page } = parse(input, query);
    return this.tmdb.search(type, q, locale, page);
  }
}
