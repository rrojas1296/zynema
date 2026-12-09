import { ConflictException, Injectable } from "@nestjs/common";
import type { CanActivate } from "@nestjs/common";
import { PrismaService } from "../../../prisma/services/prisma.service.js";

@Injectable()
export class InstallationGuard implements CanActivate {
  constructor(private readonly db: PrismaService) {}

  async canActivate() {
    if (
      await this.db.serverSettings.findUnique({ where: { singleton: true }, select: { id: true } })
    ) {
      throw new ConflictException("ALREADY_CONFIGURED");
    }
    return true;
  }
}
