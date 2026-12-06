import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import { Body, Controller, Get, Put, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { localeSchema } from "../../catalog/schemas/catalog.schemas.js";
import { HomeService } from "../services/home.service.js";

const forProfile = z.object({ profileId: z.uuid(), locale: localeSchema });
const favorite = z.object({ profileId: z.uuid(), mediaId: z.uuid(), favorite: z.boolean() });

@ApiTags("home")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class HomeController {
  constructor(private readonly homeService: HomeService) {}

  @DocumentedQuery(forProfile)
  @Get("home")
  home(@Req() { principal }: AuthenticatedRequest, @Query() raw: unknown) {
    const { profileId, locale } = parse(forProfile, raw);
    return this.homeService.home(principal.account.id, profileId, locale);
  }

  @DocumentedQuery(forProfile.extend(paginationSchema.shape))
  @Get("favorites")
  favorites(@Req() { principal }: AuthenticatedRequest, @Query() raw: unknown) {
    const { profileId, locale, page, limit, q } = parse(
      forProfile.extend(paginationSchema.shape),
      raw,
    );
    return this.homeService.favorites(principal.account.id, profileId, locale, page, limit, q);
  }

  @DocumentedBody(favorite)
  @Put("favorites")
  favorite(@Req() { principal }: AuthenticatedRequest, @Body() raw: unknown) {
    const input = parse(favorite, raw);
    return this.homeService.setFavorite(
      principal.account.id,
      input.profileId,
      input.mediaId,
      input.favorite,
    );
  }
}
