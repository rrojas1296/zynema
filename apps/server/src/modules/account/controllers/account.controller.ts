import { DocumentedBody, DocumentedQuery } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { parse } from "../../../common/utils/validation.js";
import { AllowExpiredSubscription, AuthGuard } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { AccountService } from "../services/account.service.js";
import { preferenceSchema } from "../schemas/preferences.schema.js";

const sessionsQuery = paginationSchema.extend({ deviceId: z.uuid().optional() });

@ApiTags("account")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("account")
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @AllowExpiredSubscription()
  @Get("subscription")
  subscription(@Req() { principal }: AuthenticatedRequest) {
    return this.account.subscription(principal.account.id);
  }

  @Get("preferences")
  preferences(@Req() { principal }: AuthenticatedRequest) {
    return this.account.preferences(principal.account.id);
  }

  @DocumentedBody(preferenceSchema)
  @Put("preferences")
  update(@Req() { principal }: AuthenticatedRequest, @Body() input: unknown) {
    return this.account.updatePreferences(principal.account.id, parse(preferenceSchema, input));
  }

  @DocumentedQuery(paginationSchema)
  @Get("devices")
  devices(@Req() { principal }: AuthenticatedRequest, @Query() query: unknown) {
    return this.account.devices(principal.account.id, parse(paginationSchema, query));
  }

  @DocumentedQuery(sessionsQuery)
  @Get("sessions")
  sessions(@Req() { principal }: AuthenticatedRequest, @Query() query: unknown) {
    return this.account.sessions(
      principal.account.id,
      parse(sessionsQuery, query),
      principal.sessionId,
    );
  }

  @Delete("devices/:id")
  @HttpCode(204)
  revokeDevice(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.account.revokeDevice(principal.account.id, parse(z.uuid(), id));
  }

  @Delete("sessions/:id")
  @HttpCode(204)
  revokeSession(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.account.revokeSession(principal.account.id, parse(z.uuid(), id));
  }
}
