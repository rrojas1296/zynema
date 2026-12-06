import { DocumentedQuery } from "../../../common/decorators/openapi.js";
import { Controller, Get, Param, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { catalogSchema, detailsSchema, localeSchema } from "../schemas/catalog.schemas.js";
import { CatalogService } from "../services/catalog.service.js";

@ApiTags("catalog")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @DocumentedQuery(catalogSchema)
  @Get("search")
  search(@Query() query: unknown) {
    return this.catalog.list(parse(catalogSchema, query));
  }

  @DocumentedQuery(catalogSchema)
  @Get("movies")
  movies(@Query() query: unknown) {
    return this.catalog.list({ ...parse(catalogSchema, query), type: "MOVIE" });
  }

  @DocumentedQuery(catalogSchema)
  @Get("series")
  series(@Query() query: unknown) {
    return this.catalog.list({ ...parse(catalogSchema, query), type: "SERIES" });
  }

  @Get("genres")
  genres(@Query("locale") locale: string | undefined) {
    return this.catalog.genres(parse(localeSchema, locale));
  }

  @DocumentedQuery(detailsSchema)
  @Get("movies/:id")
  movie(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Query() query: unknown,
  ) {
    return this.catalog.details(
      principal.account.id,
      parse(z.uuid(), id),
      "MOVIE",
      parse(detailsSchema, query),
    );
  }

  @DocumentedQuery(detailsSchema)
  @Get("series/:id")
  show(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Query() query: unknown,
  ) {
    return this.catalog.details(
      principal.account.id,
      parse(z.uuid(), id),
      "SERIES",
      parse(detailsSchema, query),
    );
  }
}
