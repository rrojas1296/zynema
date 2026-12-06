import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import { activeAccount, activeSession } from "../../auth/utils/session-account.js";
import { availableEpisode, availableMedia } from "../../catalog/utils/availability.js";

@ApiTags("dashboard")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("admin/dashboard")
export class DashboardController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async stats() {
    const now = new Date();
    const [
      movies,
      series,
      episodes,
      users,
      devices,
      streams,
      storage,
      imports,
      errors,
      activity,
      pending,
    ] = await this.db.$transaction([
      this.db.media.count({ where: { AND: [availableMedia, { type: "MOVIE" }] } }),
      this.db.media.count({ where: { AND: [availableMedia, { type: "SERIES" }] } }),
      this.db.episode.count({
        where: {
          ...availableEpisode,
          season: { deleted: false, media: { enabled: true, deleted: false } },
        },
      }),
      this.db.user.count({ where: activeAccount(now) }),
      this.db.device.count({
        where: { deleted: false, revokedAt: null, user: activeAccount(now) },
      }),
      this.db.playbackSession.count({
        where: {
          expiresAt: { gt: now },
          endedAt: null,
          deleted: false,
          profile: { deleted: false },
          session: activeSession(now),
        },
      }),
      this.db.mediaFile.aggregate({
        where: { deleted: false, status: "READY", storage: { deleted: false } },
        _sum: { size: true },
      }),
      this.db.importJob.findMany({
        where: { deleted: false, storage: { deleted: false } },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: { id: true, type: true, status: true, createdAt: true },
      }),
      this.db.mediaFile.count({ where: { deleted: false, status: "ERROR" } }),
      this.db.activityLog.findMany({
        where: { deleted: false },
        take: 8,
        orderBy: { createdAt: "desc" },
        select: { id: true, action: true, createdAt: true },
      }),
      this.db.importJob.count({
        where: {
          deleted: false,
          status: { in: ["PENDING", "PROCESSING"] },
          storage: { deleted: false },
        },
      }),
    ]);
    return {
      movies,
      series,
      episodes,
      users,
      devices,
      streams,
      bytes: storage._sum.size ?? 0n,
      recentImports: imports,
      pending,
      errors,
      activity,
    };
  }
}
