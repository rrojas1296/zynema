import { randomUUID } from "node:crypto";
import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { activeSession } from "../../auth/utils/session-account.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import { playableFile } from "../../catalog/utils/availability.js";
import { CatalogService } from "../../catalog/services/catalog.service.js";
import { PlaybackFileService } from "./playback-file.service.js";
import type {
  authorizePlayback,
  playbackTarget,
  saveProgress,
} from "../schemas/playback.schemas.js";

const metadata = z.object({
  duration: z.number().positive(),
  height: z.number().nullable(),
  width: z.number().nullable(),
  codec: z.string().nullable(),
  codecString: z.string().nullable().optional(),
  tracks: z
    .array(z.object({ type: z.string(), codecString: z.string().nullable().optional() }))
    .optional(),
  bitrate: z.number().nullable(),
});
const expires = () => new Date(Date.now() + 75_000);
const STREAM_LIMIT = 5;

@Injectable()
export class PlaybackService {
  constructor(
    private readonly db: PrismaService,
    private readonly catalog: CatalogService,
    private readonly files: PlaybackFileService,
  ) {}

  async versions(userId: string, input: z.infer<typeof playbackTarget>) {
    await this.catalog.requireProfile(userId, input.profileId);
    const versions = await this.db.mediaFile.findMany({
      where: {
        AND: [
          playableFile,
          input.kind === "movie" ? { mediaId: input.id } : { episodeId: input.id },
        ],
      },
      select: { id: true, mimeType: true, inspection: true },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    return versions.flatMap(({ id, mimeType, inspection }) => {
      const technical = metadata.safeParse(inspection);
      return technical.success ? [{ id, mimeType, ...technical.data }] : [];
    });
  }

  async authorize(
    principal: AuthenticatedRequest["principal"],
    input: z.infer<typeof authorizePlayback>,
  ) {
    const userId = principal.account.id;
    const profileId = await this.catalog.requireProfile(userId, input.profileId);
    const target = input.kind === "movie" ? { mediaId: input.id } : { episodeId: input.id };
    const file = await this.db.mediaFile.findFirst({
      where: { AND: [playableFile, { id: input.fileId }, target] },
    });
    if (!file) throw new NotFoundException("NOT_FOUND");
    const playbackId = randomUUID();
    const source = await this.files.createSource(file, playbackId);
    const progress = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      const now = new Date();
      const session = await tx.session.findFirst({
        where: {
          id: principal.sessionId,
          userId,
          AND: [activeSession(now), { user: { mustChangePassword: false } }],
        },
        select: { user: { select: { role: true } } },
      });
      if (!session) throw new ForbiddenException("FORBIDDEN");
      const profile = await tx.profile.findFirst({
        where: { id: profileId, userId, deleted: false },
        select: { id: true },
      });
      if (!profile) throw new NotFoundException("PROFILE_NOT_FOUND");
      if (input.previousId) {
        await tx.playbackSession.updateMany({
          where: { id: input.previousId, profileId, sessionId: principal.sessionId, endedAt: null },
          data: { endedAt: now },
        });
      }
      if (session.user.role !== "ADMIN") {
        const count = await tx.playbackSession.count({
          where: {
            deleted: false,
            endedAt: null,
            expiresAt: { gt: now },
            profile: { userId, deleted: false },
            session: activeSession(now),
          },
        });
        if (count >= STREAM_LIMIT) throw new ForbiddenException("STREAM_LIMIT");
      }
      await tx.playbackSession.create({
        data: {
          id: playbackId,
          profileId,
          sessionId: principal.sessionId,
          fileId: file.id,
          expiresAt: expires(),
        },
      });
      return tx.watchProgress.findFirst({
        where: { profileId, deleted: false, ...target },
        select: { position: true, completed: true },
      });
    });
    return {
      sessionId: playbackId,
      ...source,
      position: progress?.completed ? 0 : (progress?.position ?? 0),
    };
  }

  async heartbeat(sessionId: string, id: string, renew: boolean) {
    const current = await this.current(id, sessionId);
    const timing = await this.db.playbackSession.updateMany({
      where: { id, sessionId, endedAt: null, deleted: false, expiresAt: { gt: new Date() } },
      data: { expiresAt: expires() },
    });
    if (!timing.count) throw new NotFoundException("PLAYBACK_EXPIRED");
    return renew ? this.files.createSource(current.file, id) : null;
  }

  async progress(sessionId: string, input: z.infer<typeof saveProgress>) {
    const { profileId, file } = await this.current(input.sessionId, sessionId);
    const measured = metadata.safeParse(file.inspection);
    if (!measured.success) throw new NotFoundException("NOT_FOUND");
    const duration = measured.data.duration;
    const position = Math.min(input.position, duration);
    const data = {
      position,
      duration,
      completed: (input.completed && position >= duration * 0.9) || position >= duration * 0.97,
      deleted: false,
      deletedAt: null,
    };
    if (file.episodeId) {
      const key = { profileId, episodeId: file.episodeId };
      await this.db.watchProgress.upsert({
        where: { profileId_episodeId: key },
        create: { ...key, ...data },
        update: data,
      });
    } else if (file.mediaId) {
      const key = { profileId, mediaId: file.mediaId };
      await this.db.watchProgress.upsert({
        where: { profileId_mediaId: key },
        create: { ...key, ...data },
        update: data,
      });
    }
  }

  async mark(userId: string, target: z.infer<typeof playbackTarget>, completed: boolean) {
    const profileId = await this.catalog.requireProfile(userId, target.profileId);
    const association = target.kind === "movie" ? { mediaId: target.id } : { episodeId: target.id };
    const file = await this.db.mediaFile.findFirst({
      where: { AND: [playableFile, association] },
      orderBy: { createdAt: "asc" },
      select: { inspection: true },
    });
    const details = metadata.safeParse(file?.inspection);
    if (!details.success) throw new NotFoundException("NOT_FOUND");
    const duration = details.data.duration;
    const data = {
      duration,
      position: completed ? duration : 0,
      completed,
      deleted: false,
      deletedAt: null,
    };
    if (target.kind === "movie") {
      const key = { profileId, mediaId: target.id };
      await this.db.watchProgress.upsert({
        where: { profileId_mediaId: key },
        create: { ...key, ...data },
        update: data,
      });
    } else {
      const key = { profileId, episodeId: target.id };
      await this.db.watchProgress.upsert({
        where: { profileId_episodeId: key },
        create: { ...key, ...data },
        update: data,
      });
    }
    return { completed };
  }

  async end(sessionId: string, id: string) {
    await this.db.playbackSession.updateMany({
      where: { id, sessionId, endedAt: null },
      data: { endedAt: new Date() },
    });
  }

  async current(id: string, sessionId?: string, fileId?: string) {
    const now = new Date();
    const current = await this.db.playbackSession.findFirst({
      where: {
        id,
        sessionId,
        fileId,
        deleted: false,
        endedAt: null,
        expiresAt: { gt: now },
        profile: { deleted: false },
        session: { AND: [activeSession(now), { user: { mustChangePassword: false } }] },
        file: playableFile,
      },
      select: { profileId: true, file: true },
    });
    if (!current) throw new NotFoundException("PLAYBACK_EXPIRED");
    return current;
  }
}
