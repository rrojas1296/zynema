import { basename } from "node:path";
import { lstat } from "node:fs/promises";
import {
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { EpisodeMetadataService } from "../../metadata/services/episode-metadata.service.js";
import { FfprobeService, videoFormat } from "../../processing/services/ffprobe.service.js";
import { LocalStorageProvider } from "../../storage/providers/local-storage.provider.js";
import { StorageService } from "../../storage/services/storage.service.js";
import { ImportMediaService } from "./import-media.service.js";
import type { ImportInput } from "../schemas/import.schemas.js";

@Injectable()
export class ImportsService {
  private active = 0;

  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
    private readonly inspect: FfprobeService,
    private readonly media: ImportMediaService,
    private readonly episodes: EpisodeMetadataService,
  ) {}

  async run(userId: string, input: ImportInput) {
    if (this.active >= 2) throw new ConflictException("IMPORT_BUSY");
    this.active++;
    try {
      return await this.import(userId, input);
    } finally {
      this.active--;
    }
  }

  private async import(userId: string, input: ImportInput) {
    const storage = await this.db.storage.findFirst({
      where: { id: input.storageId, enabled: true, deleted: false },
      select: { id: true },
    });
    if (!storage) throw new NotFoundException("NOT_FOUND");
    input.files.forEach(({ key }) => {
      videoFormat(key);
    });
    const job = await this.db.importJob.create({
      data: {
        storageId: storage.id,
        type: input.type,
        status: "PROCESSING",
        items: { create: input.files.map(({ key }) => ({ key, status: "PENDING" })) },
      },
      include: { items: true },
    });
    let successful = 0;
    const targets = new Map<string, Awaited<ReturnType<ImportMediaService["resolve"]>>>();
    for (const entry of job.items) {
      const fileInput = input.files.find(({ key }) => key === entry.key)!;
      const request =
        input.type === "SERIES"
          ? (fileInput as Extract<ImportInput, { type: "SERIES" }>["files"][number])
          : undefined;
      try {
        const identity =
          fileInput.tmdbId || fileInput.mediaId || fileInput.title ? fileInput : input;
        const targetInput = {
          ...input,
          tmdbId: identity.tmdbId,
          mediaId: identity.mediaId,
          title: identity.title,
          year: identity.year,
          translations: identity.translations,
          genres: identity.genres,
        };
        const identityKey = JSON.stringify([
          input.type,
          identity.mediaId,
          identity.tmdbId,
          identity.title,
          identity.year,
          identity.translations,
          identity.genres,
          input.type === "MOVIE" && !identity.mediaId && !identity.tmdbId ? entry.key : undefined,
        ]);
        const existing = await this.db.mediaFile.findUnique({
          where: { storageId_key: { storageId: storage.id, key: entry.key } },
        });
        if (existing) throw new ConflictException("FILE_ALREADY_REGISTERED");
        const file = await this.inspectSource(storage.id, entry.key);
        const target = targets.get(identityKey) ?? (await this.media.resolve(targetInput));
        targets.set(identityKey, target);
        const episodeId = request
          ? await this.resolveEpisode(target, request.season, request.episode)
          : undefined;
        await this.db.$transaction([
          this.db.mediaFile.create({
            data: {
              ...file,
              key: entry.key,
              originalName: basename(entry.key),
              storageId: storage.id,
              mediaId: episodeId ? undefined : target.id,
              episodeId,
              status: "READY",
              origin: "EXTERNAL",
            },
          }),
          this.db.importItem.update({ where: { id: entry.id }, data: { status: "READY" } }),
        ]);
        successful++;
      } catch (error) {
        const message =
          error instanceof HttpException && /^[A-Z_]+$/.test(error.message)
            ? error.message
            : "IMPORT_ITEM_FAILED";
        await this.db.importItem.update({
          where: { id: entry.id },
          data: { status: "ERROR", error: message },
        });
      }
    }
    const status = successful === job.items.length ? "READY" : successful ? "PARTIAL" : "ERROR";
    const [result] = await this.db.$transaction([
      this.db.importJob.update({
        where: { id: job.id },
        data: { status },
        include: { items: true },
      }),
      this.db.activityLog.create({
        data: { userId, action: "IMPORT_FINISHED", subjectId: job.id },
      }),
    ]);
    return result;
  }

  async inspectSource(storageId: string, key: string) {
    return this.storage.operateSaved(storageId, async (provider) => {
      if (provider instanceof LocalStorageProvider) {
        const path = await provider.existingPath(key);
        const stat = await lstat(path, { bigint: true });
        if (!stat.isFile() || stat.size <= 0n)
          throw new UnprocessableEntityException("UNSUPPORTED_FILE");
        return { size: stat.size, ...(await this.inspect.inspect(path, key, false)) };
      }
      const stat = await provider.stat(key);
      if (!stat.ContentLength) throw new UnprocessableEntityException("UNSUPPORTED_FILE");
      return {
        size: BigInt(stat.ContentLength),
        ...(await this.inspect.inspect(await provider.playbackUrl(key, 90), key, true)),
      };
    });
  }

  private async resolveEpisode(
    target: { id: string; tmdbId: number | null },
    season: number,
    number: number,
  ) {
    const episode = await this.episodes.resolve(target.id, season, number);
    return episode.id;
  }
}
