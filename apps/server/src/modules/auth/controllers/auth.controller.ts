import { DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { parse } from "../../../common/utils/validation.js";
import { AllowExpiredSubscription, AllowPendingPassword, AuthGuard } from "../guards/auth.guard.js";
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
} from "../schemas/auth.schemas.js";
import { AuthService } from "../services/auth.service.js";
import type { AuthenticatedRequest } from "../utils/session-account.js";
import { SessionService } from "../services/session.service.js";
import { sessionExpiryMs } from "../services/session-tokens.service.js";
import {
  clearWebSession,
  readWebRefresh,
  requireSameOrigin,
  setWebSession,
} from "../utils/web-session-cookie.js";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @DocumentedBody(loginSchema)
  @Post("login")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 8 } })
  login(@Body() body: unknown) {
    return this.auth.login(parse(loginSchema, body));
  }

  @Post("register")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  register(@Body() body: unknown) {
    return this.auth.register(parse(registerSchema, body));
  }

  @Post("web/register")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  async webRegister(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireSameOrigin(req, res);
    const session = await this.auth.register(parse(registerSchema, body));
    return setWebSession(res, session, new Date(Date.now() + sessionExpiryMs));
  }

  @DocumentedBody(refreshSchema)
  @Post("refresh")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  refresh(@Body() body: unknown) {
    return this.sessions.refresh(parse(refreshSchema, body).refreshToken);
  }

  @Post("web/login")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 8 } })
  async webLogin(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireSameOrigin(req, res);
    const expires = new Date(Date.now() + sessionExpiryMs);
    const session = await this.auth.login(parse(loginSchema, body));
    return setWebSession(res, session, expires);
  }

  @Post("web/refresh")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  async webRefresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    requireSameOrigin(req, res);
    const { session, expiresAt } = await this.sessions.refreshWithExpiry(readWebRefresh(req) ?? "");
    return setWebSession(res, session, expiresAt);
  }

  @Post("web/logout")
  @HttpCode(204)
  async webLogout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    requireSameOrigin(req, res);
    const token = readWebRefresh(req);
    if (token) {
      try {
        await this.sessions.revokeRefresh(token);
      } catch (error) {
        if (!(error instanceof UnauthorizedException)) throw error;
      }
    }
    clearWebSession(res);
  }

  @Get("session")
  @ApiBearerAuth()
  @AllowExpiredSubscription()
  @AllowPendingPassword()
  @UseGuards(AuthGuard)
  session(@Req() { principal }: AuthenticatedRequest) {
    return principal.account;
  }

  @Post("logout")
  @HttpCode(204)
  @ApiBearerAuth()
  @AllowExpiredSubscription()
  @AllowPendingPassword()
  @UseGuards(AuthGuard)
  logout(@Req() { principal }: AuthenticatedRequest) {
    return this.sessions.revoke(principal.sessionId);
  }

  @AllowExpiredSubscription()
  @DocumentedBody(changePasswordSchema)
  @Post("change-password")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 8 } })
  @ApiBearerAuth()
  @AllowPendingPassword()
  @UseGuards(AuthGuard)
  changePassword(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.auth.changePassword(principal, parse(changePasswordSchema, body));
  }
}
