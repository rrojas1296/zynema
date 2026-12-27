import { Injectable, NotFoundException } from "@nestjs/common";
import type { z } from "zod";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import type { paginationSchema } from "../../../common/utils/pagination.js";
import type { preferenceSchema } from "../schemas/preferences.schema.js";
import { subscriptionStatus } from "../../users/utils/subscription.js";

const preferenceFields = {
  locale: true,
  metadataLocale: true,
  audio: true,
  subtitles: true,
  quality: true,
  autoplay: true,
} as const;
const defaults = {
  locale: "es",
  metadataLocale: "es",
  audio: "es",
  subtitles: "es",
  quality: "auto",
  autoplay: true,
};

@Injectable()
export class AccountService {
  constructor(private readonly db: PrismaService) {}

  async subscription(userId: string) {
    const user = await this.db.user.findFirst({
      where: { id: userId, deleted: false, suspended: false },
      select: { expiresAt: true, activationPending: true },
    });
    if (!user) throw new NotFoundException("NOT_FOUND");
    return subscriptionStatus(user.expiresAt, new Date(), user.activationPending);
  }

  async preferences(userId: string) {
    return (
      (await this.db.userPreference.findFirst({
        where: { userId, deleted: false },
        select: preferenceFields,
      })) ?? defaults
    );
  }

  updatePreferences(userId: string, input: z.infer<typeof preferenceSchema>) {
    return this.db.userPreference.upsert({
      where: { userId },
      create: { userId, ...input },
      update: { ...input, deleted: false, deletedAt: null },
      select: preferenceFields,
    });
  }

  async devices(userId: string, query: z.infer<typeof paginationSchema>) {
    const where = {
      userId,
      deleted: false,
      name: { contains: query.q, mode: "insensitive" as const },
    };
    const [items, total] = await this.db.$transaction([
      this.db.device.findMany({
        where,
        orderBy: [{ lastSeenAt: "desc" }, { id: "asc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          name: true,
          platform: true,
          type: true,
          lastSeenAt: true,
          createdAt: true,
          revokedAt: true,
        },
      }),
      this.db.device.count({ where }),
    ]);
    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async sessions(
    userId: string,
    { page, limit, q, deviceId }: z.infer<typeof paginationSchema> & { deviceId?: string },
    currentSessionId: string,
  ) {
    const where = {
      userId,
      deleted: false,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      ...(deviceId ? { deviceId } : {}),
      device: {
        ...(deviceId ? { deleted: false, revokedAt: null } : {}),
        name: { contains: q, mode: "insensitive" as const },
      },
    };
    const [items, total] = await this.db.$transaction([
      this.db.session.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: (page - 1) * limit,
        select: { id: true, createdAt: true, expiresAt: true, device: { select: { name: true } } },
      }),
      this.db.session.count({ where }),
    ]);
    return {
      items: items.map((item) => ({ ...item, current: item.id === currentSessionId })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async revokeSession(userId: string, id: string) {
    const result = await this.db.session.updateMany({
      where: { userId, id, deleted: false },
      data: { revokedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException("NOT_FOUND");
  }

  async revokeDevice(userId: string, id: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const now = new Date();
      const result = await tx.device.updateMany({
        where: { id, userId, deleted: false },
        data: { revokedAt: now },
      });
      if (!result.count) throw new NotFoundException("NOT_FOUND");
      await tx.session.updateMany({
        where: { userId, deviceId: id, revokedAt: null },
        data: { revokedAt: now },
      });
    });
  }
}
