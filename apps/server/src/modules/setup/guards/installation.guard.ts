import { createHash, timingSafeEqual } from "node:crypto";
import { ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

@Injectable()
export class InstallationGuard implements CanActivate {
  constructor(
    @Inject(ENVIRONMENT) private readonly env: Environment,
    private readonly db: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.get("X-Installation-Token");
    if (
      !token ||
      token.length > 256 ||
      !timingSafeEqual(digest(token), digest(this.env.INSTALLATION_TOKEN))
    ) {
      throw new ForbiddenException("INSTALLATION_TOKEN_INVALID");
    }
    if (
      await this.db.serverSettings.findUnique({ where: { singleton: true }, select: { id: true } })
    ) {
      throw new ConflictException("ALREADY_CONFIGURED");
    }
    return true;
  }
}
