import { DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags, ApiBody, ApiConsumes, ApiOperation } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { ProfilesService } from "../services/profiles.service.js";
import { ProfileAvatarService } from "../services/profile-avatar.service.js";

import { profileSchema as profile } from "../schemas/profiles.schema.js";

@ApiTags("profiles")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("profiles")
export class ProfilesController {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly avatars: ProfileAvatarService,
  ) {}

  @Post("avatar")
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: "Upload a profile photo (JPG, PNG or WebP; maximum 5 MiB)" })
  @ApiConsumes("image/jpeg", "image/png", "image/webp")
  @ApiBody({ schema: { type: "string", format: "binary" } })
  uploadAvatar(@Req() request: AuthenticatedRequest) {
    return this.avatars.upload(request);
  }

  @Get()
  list(@Req() { principal }: AuthenticatedRequest) {
    return this.profiles.list(principal.account.id);
  }

  @DocumentedBody(profile)
  @Post()
  create(@Req() { principal }: AuthenticatedRequest, @Body() input: unknown) {
    return this.profiles.create(principal.account.id, parse(profile, input));
  }

  @DocumentedBody(profile)
  @Patch(":id")
  edit(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.profiles.edit(principal.account.id, parse(z.uuid(), id), parse(profile, input));
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.profiles.remove(principal.account.id, parse(z.uuid(), id));
  }
}
