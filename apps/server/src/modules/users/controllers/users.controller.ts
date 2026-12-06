import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { profileSchema } from "../../profiles/schemas/profiles.schema.js";
import { ProfilesService } from "../../profiles/services/profiles.service.js";
import { editUserSchema, newUserSchema, resetPasswordSchema } from "../schemas/users.schemas.js";
import { UsersService } from "../services/users.service.js";

@ApiTags("users")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("users")
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly profiles: ProfilesService,
  ) {}

  @DocumentedQuery(paginationSchema)
  @Get()
  list(@Req() { principal }: AuthenticatedRequest, @Query() query: unknown) {
    return this.users.list(principal.account, parse(paginationSchema, query));
  }

  @Get(":id")
  get(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.users.get(principal.account, parse(z.uuid(), id));
  }

  @DocumentedBody(newUserSchema)
  @Post()
  create(@Req() { principal }: AuthenticatedRequest, @Body() input: unknown) {
    return this.users.create(principal.account, parse(newUserSchema, input));
  }

  @DocumentedBody(editUserSchema)
  @Patch(":id")
  edit(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.users.edit(principal.account, parse(z.uuid(), id), parse(editUserSchema, input));
  }

  @DocumentedBody(resetPasswordSchema)
  @Post(":id/reset-password")
  @HttpCode(204)
  reset(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.users.reset(
      principal.account,
      parse(z.uuid(), id),
      parse(resetPasswordSchema, input),
    );
  }

  @Get(":id/profiles")
  async listProfiles(@Req() { principal }: AuthenticatedRequest, @Param("id") raw: string) {
    const id = parse(z.uuid(), raw);
    await this.users.get(principal.account, id);
    return this.profiles.list(id);
  }

  @DocumentedBody(profileSchema)
  @Post(":id/profiles")
  async createProfile(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") raw: string,
    @Body() body: unknown,
  ) {
    const id = parse(z.uuid(), raw);
    await this.users.get(principal.account, id);
    return this.profiles.create(id, parse(profileSchema, body));
  }

  @DocumentedBody(profileSchema)
  @Patch(":id/profiles/:profileId")
  async editProfile(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") raw: string,
    @Param("profileId") profileId: string,
    @Body() body: unknown,
  ) {
    const id = parse(z.uuid(), raw);
    await this.users.get(principal.account, id);
    return this.profiles.edit(id, parse(z.uuid(), profileId), parse(profileSchema, body));
  }

  @Delete(":id/profiles/:profileId")
  @HttpCode(204)
  async removeProfile(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") raw: string,
    @Param("profileId") profileId: string,
  ) {
    const id = parse(z.uuid(), raw);
    await this.users.get(principal.account, id);
    return this.profiles.remove(id, parse(z.uuid(), profileId));
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.users.remove(principal.account, parse(z.uuid(), id));
  }
}
