import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { activeAccount } from "../../auth/utils/session-account.js";
import { profileIdentity } from "../utils/profile-identity.js";

const profileFields = { id: true, name: true, avatar: true, avatarGradient: true } as const;
interface ProfileInput {
  name: string;
  avatar?: string | null;
}

@Injectable()
export class ProfilesService {
  constructor(private readonly db: PrismaService) {}

  list(userId: string) {
    return this.db.profile.findMany({
      where: { userId, deleted: false, user: activeAccount(new Date()) },
      select: profileFields,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  }

  create(userId: string, input: ProfileInput) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const user = await tx.user.findFirst({
        where: { id: userId, ...activeAccount(new Date()) },
        select: {
          maxProfiles: true,
          _count: { select: { profiles: { where: { deleted: false } } } },
        },
      });
      if (!user) throw new NotFoundException("NOT_FOUND");
      if (user._count.profiles >= user.maxProfiles) throw new ForbiddenException("PROFILE_LIMIT");
      return tx.profile.create({
        data: { userId, ...profileIdentity(input) },
        select: profileFields,
      });
    });
  }

  async edit(userId: string, id: string, input: ProfileInput) {
    const [profile] = await this.db.profile.updateManyAndReturn({
      where: { id, userId, deleted: false, user: activeAccount(new Date()) },
      data: { name: input.name, avatar: input.avatar },
      select: profileFields,
    });
    if (!profile) throw new NotFoundException("NOT_FOUND");
    return profile;
  }

  async remove(userId: string, id: string) {
    await this.db.$transaction(async (tx) => {
      // Serialize profile-count changes with creation and playback admission.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const removed = await tx.profile.updateMany({
        where: { id, userId, deleted: false },
        data: { deleted: true, deletedAt: new Date() },
      });
      if (!removed.count) throw new NotFoundException("NOT_FOUND");
    });
  }
}
