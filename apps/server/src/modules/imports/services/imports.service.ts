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
import type { BrowserInspection } from "../../processing/schemas/browser-inspection.schema.js";
import { LocalStorageProvider } from "../../storage/providers/local-storage.provider.js";
import { StorageService } from "../../storage/services/storage.service.js";
import { ImportMediaService } from "./import-media.service.js";
import type { ImportInput } from "../schemas/import.schemas.js";

type UploadInspection = {
  id: string;
  size: bigint;
  legacy: boolean;
  browser?: BrowserInspection;
  verifiedLocalPath?: string;
};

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

  async inspectSource(storageId: string, key: string, upload?: UploadInspection) {
    return this.storage.operateSaved(storageId, async (provider) => {
      if (upload?.verifiedLocalPath) return this.inspectLocalSource(upload.verifiedLocalPath, key, upload);
      if (provider instanceof LocalStorageProvider)
        return this.inspectLocalSource(await provider.existingPath(key), key, upload);
      const stat = await provider.stat(key);
      if (!stat.ContentLength) throw new UnprocessableEntityException("UNSUPPORTED_FILE");
      const size = BigInt(stat.ContentLength);
      if (upload && (size !== upload.size || (!upload.legacy && stat.Metadata?.["zynema-upload"] !== upload.id)))
        throw new UnprocessableEntityException("UPLOAD_OBJECT_MISMATCH");
      if (upload?.browser) return this.fromBrowser(size, key, upload.browser);
      return { size, ...(await this.inspect.inspect(await provider.playbackUrl(key, 90), key, true)) };
    });
  }

  private async inspectLocalSource(path: string, key: string, upload?: UploadInspection) {
    const stat = await lstat(path, { bigint: true });
    if (!stat.isFile() || stat.size <= 0n) throw new UnprocessableEntityException("UNSUPPORTED_FILE");
    if (upload && stat.size !== upload.size) throw new UnprocessableEntityException("UPLOAD_OBJECT_MISMATCH");
    if (upload?.browser) return this.fromBrowser(stat.size, key, upload.browser);
    return { size: stat.size, ...(await this.inspect.inspect(path, key, false)) };
  }

  private fromBrowser(size: bigint, key: string, browser: BrowserInspection) {
    const { extension, mime, format } = videoFormat(key);
    return {
      size, extension, mimeType: mime,
      inspection: {
        ...browser,
        source: "browser",
        frameRate: null,
        bitrate: Math.round(Number(size) * 8 / Math.max(browser.duration, 0.001)),
        container: format,
        hdr: browser.hdr ?? false,
      },
    };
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
