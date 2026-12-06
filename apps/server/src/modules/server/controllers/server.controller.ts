import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../../../prisma/services/prisma.service.js";

@ApiTags("discovery")
@Controller()
export class ServerController {
  constructor(private readonly database: PrismaService) {}

  @Get("health")
  async health() {
    try {
      await this.database.$queryRaw`SELECT 1`;
      return { healthy: true };
    } catch {
      throw new ServiceUnavailableException("DATABASE_UNAVAILABLE");
    }
  }

  @Get("server/info")
  async info() {
    const settings = await this.database.serverSettings.findFirst({
      where: { singleton: true, deleted: false },
      select: { id: true, name: true, description: true, logo: true },
    });
    return {
      product: "Zynema",
      apiVersion: 1,
      id: settings?.id ?? null,
      name: settings?.name ?? "Zynema",
      description: settings?.description ?? null,
      logo: settings?.logo ?? null,
    };
  }

  @Get("setup/status")
  async status() {
    return {
      configured: (await this.database.serverSettings.count({ where: { singleton: true } })) > 0,
    };
  }
}
