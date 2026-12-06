import { DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { uploadInput, UploadsService } from "../services/uploads.service.js";

@ApiTags("uploads")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("uploads")
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @DocumentedBody(uploadInput)
  @Post()
  create(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.uploads.create(principal.account.id, parse(uploadInput, body));
  }

  @Get(":id")
  status(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.uploads.status(principal.account.id, parse(z.uuid(), id));
  }

  @Post(":id/parts/:number")
  sign(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("number") part: string,
  ) {
    return this.uploads.sign(
      principal.account.id,
      parse(z.uuid(), id),
      parse(z.coerce.number().int().min(1).max(1024), part),
    );
  }

  @Put(":id/data")
  local(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.uploads.local(request.principal.account.id, parse(z.uuid(), id), request);
  }

  @Post(":id/complete")
  complete(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.uploads.complete(principal.account.id, parse(z.uuid(), id));
  }

  @Delete(":id")
  @HttpCode(204)
  abort(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.uploads.abort(principal.account.id, parse(z.uuid(), id));
  }
}
