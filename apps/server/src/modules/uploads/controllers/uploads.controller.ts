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
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { checksumInput, uploadInput, UploadsService } from "../services/uploads.service.js";
import { uploadHistoryQuery, uploadWatchQuery } from "../schemas/upload-history.schema.js";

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

  @Get()
  list(@Req() { principal }: AuthenticatedRequest, @Query() query: unknown) {
    return this.uploads.list(principal.account.id, parse(uploadWatchQuery, query).watch);
  }

  @Get("history")
  history(@Req() { principal }: AuthenticatedRequest, @Query() query: unknown) {
    return this.uploads.history(principal.account.id, parse(uploadHistoryQuery, query));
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
    @Body() body: unknown,
  ) {
    return this.uploads.sign(
      principal.account.id,
      parse(z.uuid(), id),
      parse(z.coerce.number().int().min(1).max(1024), part),
      parse(z.object({ checksum: checksumInput.optional() }), body ?? {}).checksum,
    );
  }

  @Put(":id/parts/:number")
  localPart(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Param("number") number: string) {
    return this.uploads.localPart(request.principal.account.id, parse(z.uuid(), id),
      parse(z.coerce.number().int().min(1).max(1024), number), request);
  }

  @Post(":id/parts/:number/confirm")
  confirm(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string,
    @Param("number") number: string, @Body() body: unknown) {
    return this.uploads.confirm(principal.account.id, parse(z.uuid(), id),
      parse(z.coerce.number().int().min(1).max(1024), number),
      parse(z.object({ checksum: checksumInput }), body).checksum);
  }

  @Post(":id/retry")
  retry(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.uploads.retry(principal.account.id, parse(z.uuid(), id));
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
