import { randomUUID } from "node:crypto";
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { ImportsService } from "../../imports/services/imports.service.js";
import { videoFormat } from "../../processing/services/ffprobe.service.js";
import { LocalStorageProvider } from "../../storage/providers/local-storage.provider.js";
import { S3StorageProvider } from "../../storage/providers/s3-storage.provider.js";
import { StorageService } from "../../storage/services/storage.service.js";
import { storageKey } from "../../storage/schemas/storage.schemas.js";

const partSize = 64 * 1024 * 1024;
export const uploadInput = z.object({
  id: z.uuid().optional(),
  storageId: z.uuid(),
  folder: storageKey.default(""),
  targetId: z.uuid(),
  kind: z.enum(["movie", "episode"]),
  originalName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine((name) => !/[\\/]/.test(name)),
  size: z
    .number()
    .int()
    .min(1)
    .max(partSize * 1024),
});

@Injectable()
export class UploadsService {
  private readonly active = new Map<string, { controller: AbortController; done: Promise<void> }>();
  private readonly creating = new Map<string, { userId: string; done: Promise<void> }>();

  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
    private readonly imports: ImportsService,
  ) {}

  async create(userId: string, input: z.infer<typeof uploadInput>) {
    const id = input.id ?? randomUUID();
    if (this.creating.has(id)) throw new ConflictException("UPLOAD_BUSY");
    let finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    this.creating.set(id, { userId, done });
    try {
      return await this.createSession(userId, { ...input, id });
    } finally {
      this.creating.delete(id);
      finish();
    }
  }

  private async createSession(userId: string, input: z.infer<typeof uploadInput> & { id: string }) {
    if (await this.db.uploadSession.findUnique({ where: { id: input.id }, select: { id: true } }))
      throw new ConflictException("UPLOAD_BUSY");
    const fileId = randomUUID();
    const { extension, mime } = videoFormat(input.originalName);
    const target = await this.target(input);
    const key = [input.folder, target.path, `${fileId}${extension}`].filter(Boolean).join("/");
    const uploadId = await this.storage.operateSaved(input.storageId, async (provider) => {
      if (provider instanceof S3StorageProvider) return provider.startUpload(key, mime);
      await provider.existingPath(input.folder);
      return null;
    });
    try {
      const [upload] = await this.db.$transaction([
        this.db.uploadSession.create({
          data: {
            id: input.id,
            userId,
            storageId: input.storageId,
            key,
            size: BigInt(input.size),
            uploadId,
            expiresAt: new Date(Date.now() + 4 * 60 * 60_000),
          },
        }),
        this.db.mediaFile.create({
          data: {
            id: fileId,
            storageId: input.storageId,
            key,
            ...target.link,
            origin: "MANAGED",
            status: "UPLOADING",
            size: BigInt(input.size),
            mimeType: mime,
            extension,
            originalName: input.originalName,
          },
        }),
      ]);
      return { id: upload.id, mode: uploadId ? "multipart" : "local", partSize };
    } catch (error) {
      if (uploadId)
        await this.storage
          .operateSaved(input.storageId, (provider) =>
            provider instanceof S3StorageProvider
              ? provider.abortUpload(key, uploadId)
              : Promise.resolve(),
          )
          .catch(() => undefined);
      throw error;
    }
  }

  async status(userId: string, id: string) {
    const pending = this.creating.get(id);
    if (pending?.userId === userId) await pending.done;
    const upload = await this.db.uploadSession.findFirst({
      where: { id, userId },
      select: { storageId: true, key: true },
    });
    if (!upload) throw new NotFoundException("NOT_FOUND");
    const file = await this.db.mediaFile.findUnique({
      where: { storageId_key: upload },
      select: { status: true, deleted: true },
    });
    return { status: file && !file.deleted ? file.status : "DISABLED" };
  }

  async sign(userId: string, id: string, number: number) {
    const upload = await this.require(userId, id);
    const { uploadId } = upload;
    const length = Math.min(partSize, Number(upload.size) - (number - 1) * partSize);
    if (!uploadId || length <= 0) throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
    const url = await this.storage.operateSaved(upload.storageId, async (provider) => {
      if (!(provider instanceof S3StorageProvider))
        throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
      return provider.signPart(upload.key, uploadId, number, length);
    });
    return { url };
  }

  async local(userId: string, id: string, stream: Request) {
    const upload = await this.require(userId, id);
    if (
      upload.uploadId ||
      stream.headers["content-type"] !== "application/octet-stream" ||
      stream.headers["content-length"] !== upload.size.toString()
    )
      throw new UnprocessableEntityException("UPLOAD_INVALID_SIZE");
    await this.claim(upload, "PROCESSING");
    const controller = new AbortController();
    let finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    this.active.set(id, { controller, done });
    try {
      await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (!(provider instanceof LocalStorageProvider))
          throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
        await provider.writeManaged(upload.key, stream, Number(upload.size), controller.signal);
      });
    } catch (error) {
      await this.db.mediaFile.updateMany({
        where: {
          storageId: upload.storageId,
          key: upload.key,
          status: "PROCESSING",
          deleted: false,
        },
        data: { status: "UPLOADING" },
      });
      throw error;
    } finally {
      this.active.delete(id);
      finish();
    }
    return this.finalize(upload);
  }

  async complete(userId: string, id: string) {
    const upload = await this.require(userId, id);
    const { uploadId } = upload;
    if (!uploadId) throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
    await this.claim(upload, "PROCESSING");
    const controller = new AbortController();
    let finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    this.active.set(id, { controller, done });
    try {
      await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (!(provider instanceof S3StorageProvider))
          throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
        await provider.completeUpload(upload.key, uploadId, Number(upload.size), partSize);
      });
    } catch (error) {
      await this.db.mediaFile.updateMany({
        where: {
          storageId: upload.storageId,
          key: upload.key,
          status: "PROCESSING",
          deleted: false,
        },
        data: { status: "UPLOADING" },
      });
      throw error;
    } finally {
      this.active.delete(id);
      finish();
    }
    return this.finalize(upload);
  }

  async abort(userId: string, id: string) {
    const pending = this.creating.get(id);
    if (pending?.userId === userId) await pending.done;
    const upload = await this.require(userId, id, true);
    const claimed = await this.db.mediaFile.updateMany({
      where: {
        storageId: upload.storageId,
        key: upload.key,
        origin: "MANAGED",
        deleted: false,
        status: { in: ["UPLOADING", "PROCESSING", "ERROR", "DISABLED"] },
      },
      data: { status: "DISABLED" },
    });
    if (!claimed.count) throw new ConflictException("UPLOAD_BUSY");
    const operation = this.active.get(id);
    operation?.controller.abort();
    await operation?.done;
    // A cleanup failure leaves the session addressable for another cancellation.
    const { uploadId } = upload;
    if (uploadId)
      await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (provider instanceof S3StorageProvider) await provider.abortUpload(upload.key, uploadId);
      });
    await this.discard(upload);
    const deleted = { deleted: true, deletedAt: new Date() };
    await this.db.$transaction([
      this.db.uploadSession.update({ where: { id }, data: deleted }),
      this.db.mediaFile.updateMany({
        where: { storageId: upload.storageId, key: upload.key },
        data: deleted,
      }),
    ]);
  }

  private async finalize(upload: { id: string; storageId: string; key: string; size: bigint }) {
    const where = { storageId_key: { storageId: upload.storageId, key: upload.key } };
    const deleted = { deleted: true, deletedAt: new Date() };
    try {
      const inspection = await this.imports.inspectSource(upload.storageId, upload.key);
      if (inspection.size !== upload.size)
        throw new UnprocessableEntityException("UPLOAD_INVALID_SIZE");
      const [file] = await this.db.$transaction([
        this.db.mediaFile.update({
          where: { ...where, status: "PROCESSING", deleted: false },
          data: { ...inspection, status: "READY" },
          select: { id: true, status: true },
        }),
        this.db.uploadSession.update({ where: { id: upload.id }, data: deleted }),
      ]);
      return file;
    } catch (error) {
      await this.db.mediaFile.updateMany({
        where: {
          storageId: upload.storageId,
          key: upload.key,
          status: "PROCESSING",
          deleted: false,
        },
        data: { status: "ERROR" },
      });
      // A failed cleanup keeps the session live for an explicit retry/cancel.
      await this.discard(upload);
      await this.db.uploadSession.update({ where: { id: upload.id }, data: deleted });
      throw error;
    }
  }

  private async discard(upload: { storageId: string; key: string }) {
    await this.storage.operateSaved(upload.storageId, (provider) =>
      provider.discardManaged(upload.key),
    );
  }

  private async claim(
    upload: { storageId: string; key: string },
    status: "PROCESSING" | "DISABLED",
  ) {
    const claimed = await this.db.mediaFile.updateMany({
      where: {
        storageId: upload.storageId,
        key: upload.key,
        deleted: false,
        status: "UPLOADING",
        origin: "MANAGED",
      },
      data: { status },
    });
    if (!claimed.count) throw new ConflictException("UPLOAD_BUSY");
  }

  private async require(userId: string, id: string, allowExpired = false) {
    const upload = await this.db.uploadSession.findFirst({
      where: {
        id,
        userId,
        deleted: false,
        expiresAt: allowExpired ? undefined : { gt: new Date() },
      },
    });
    if (!upload) throw new NotFoundException("NOT_FOUND");
    return upload;
  }

  private async target({ kind, targetId }: z.infer<typeof uploadInput>) {
    if (kind === "movie") {
      const movie = await this.db.media.findFirst({
        where: { id: targetId, deleted: false, type: "MOVIE" },
        select: { id: true },
      });
      if (!movie) throw new NotFoundException("NOT_FOUND");
      return { path: `movies/${movie.id}`, link: { mediaId: movie.id } };
    }
    const episode = await this.db.episode.findFirst({
      where: {
        id: targetId,
        deleted: false,
        season: { deleted: false, media: { deleted: false, type: "SERIES" } },
      },
      select: { id: true, season: { select: { id: true, mediaId: true } } },
    });
    if (!episode) throw new NotFoundException("NOT_FOUND");
    return {
      path: `series/${episode.season.mediaId}/${episode.season.id}/${episode.id}`,
      link: { episodeId: episode.id },
    };
  }
}
