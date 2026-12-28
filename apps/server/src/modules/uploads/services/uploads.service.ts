import { createHash, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { ImportsService } from "../../imports/services/imports.service.js";
import { VideoInspectionException, videoFormat } from "../../processing/services/ffprobe.service.js";
import { browserInspectionSchema } from "../../processing/schemas/browser-inspection.schema.js";
import { LocalStorageProvider } from "../../storage/providers/local-storage.provider.js";
import { B2RangeVerificationError, S3StorageProvider } from "../../storage/providers/s3-storage.provider.js";
import { StorageService } from "../../storage/services/storage.service.js";
import { storageKey } from "../../storage/schemas/storage.schemas.js";
import { UploadLockService } from "./upload-lock.service.js";
import type { UploadOperationGuard } from "./upload-lock.service.js";
import { UploadProbeStaging } from "./upload-probe-staging.js";
import type { UploadProbeFile } from "./upload-probe-staging.js";
import type { UploadHistoryQuery } from "../schemas/upload-history.schema.js";

export const partSize = 64 * 1024 * 1024;
// Revisit terminal S3 intents: a timed-out request may finish remotely after its acknowledgement is lost.
export const cleanupRecheckMs = 3_600_000;
export const checksumInput = z
  .string()
  .regex(/^[a-f0-9]{64}$/i)
  .transform((value) => value.toLowerCase());
export const uploadInput = z.object({
  id: z
    .uuid()
    .transform((value) => value.toLowerCase())
    .optional(),
  storageId: z.uuid().transform((value) => value.toLowerCase()),
  folder: storageKey.default(""),
  targetId: z.uuid().transform((value) => value.toLowerCase()),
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
  lastModified: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  browserInspection: browserInspectionSchema.optional(),
});
type Upload = Prisma.UploadSessionGetPayload<{ include: { parts: true } }>;
type Input = z.infer<typeof uploadInput>;
const include = { parts: { orderBy: { number: "asc" as const } } };
type ProcessingStage = "prepare" | "finalize" | "verify" | "inspect" | "publish";

function processingFailureReason(error: unknown): string {
  if (error instanceof VideoInspectionException || error instanceof B2RangeVerificationError)
    return error.reason;
  if (error instanceof NotFoundException) return "NOT_FOUND";
  if (error instanceof Error) {
    switch (error.message) {
      case "Incomplete multipart manifest":
      case "Unexpected multipart manifest":
      case "Incomplete upload":
        return "INCOMPLETE_OR_INVALID_MANIFEST";
      case "Upload size mismatch":
        return "SIZE_MISMATCH";
      case "UPLOAD_OBJECT_MISMATCH":
        return "STORAGE_OBJECT_MISMATCH";
    }
  }
  // Never log exception objects, error messages, filenames, or S3 metadata verbatim.
  const metadata = error instanceof Error && "$metadata" in error ? error.$metadata : undefined;
  const status = metadata && typeof metadata === "object" && "httpStatusCode" in metadata
    ? metadata.httpStatusCode
    : undefined;
  if (typeof status === "number" && Number.isInteger(status) && status >= 300 && status <= 599)
    return `STORAGE_HTTP_${status}`;
  return "UNKNOWN";
}

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private readonly probeStaging = new UploadProbeStaging();

  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
    private readonly imports: ImportsService,
    private readonly locks: UploadLockService,
    @Inject(ENVIRONMENT) private readonly environment: Environment,
  ) {}

  private expiresAt() {
    return new Date(Date.now() + this.environment.UPLOAD_INACTIVITY_HOURS * 3_600_000);
  }

  async create(userId: string, input: Input) {
    const id = (input.id ?? randomUUID()).toLowerCase();
    return this.locks.run(id, async (guard) => {
      let upload = await this.db.uploadSession.findUnique({ where: { id }, include });
      if (upload) {
        if (upload.userId !== userId || !this.sameInput(upload, input))
          throw new ConflictException("UPLOAD_ID_CONFLICT");
        if (upload.status === "UPLOADING" && !upload.browserInspection && input.browserInspection) {
          await guard.assertHeld();
          upload = await this.db.uploadSession.update({
            where: { id, status: "UPLOADING" },
            data: { browserInspection: input.browserInspection },
            include,
          });
        }
      } else {
        const target = await this.target(input);
        const storage = await this.db.storage.findFirst({
          where: { id: input.storageId, enabled: true, deleted: false },
          select: { type: true },
        });
        if (!storage) throw new NotFoundException("NOT_FOUND");
        const fileId = randomUUID();
        const { extension, mime } = videoFormat(input.originalName);
        const key = [input.folder, target.path, `${fileId}${extension}`].filter(Boolean).join("/");
        // Intent and media identity commit before ANY external storage operation.
        [upload] = await this.db.$transaction([
          this.db.uploadSession.create({
            data: {
              id,
              userId,
              storageId: input.storageId,
              key,
              size: BigInt(input.size),
              mode: storage.type === "LOCAL" ? "local" : "multipart",
              partSize,
              folder: input.folder,
              targetId: input.targetId,
              kind: input.kind,
              originalName: input.originalName,
              lastModified: input.lastModified == null ? null : BigInt(input.lastModified),
              browserInspection: input.browserInspection,
              expiresAt: this.expiresAt(),
            },
            include,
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
      }
      if (upload.status === "UPLOADING" && !upload.initialized)
        upload = await this.initialize(upload, guard);
      return { id, mode: upload.mode, partSize: upload.partSize };
    });
  }

  private sameInput(upload: Upload, input: Input) {
    return (
      upload.storageId === input.storageId &&
      upload.targetId === input.targetId &&
      upload.kind === input.kind &&
      upload.folder === input.folder &&
      upload.originalName === input.originalName &&
      upload.size === BigInt(input.size) &&
      upload.lastModified === (input.lastModified == null ? null : BigInt(input.lastModified))
    );
  }

  private async initialize(upload: Upload, guard: UploadOperationGuard) {
    try {
      const uploadId = await this.storage.operateSaved(upload.storageId, async (provider) => {
        await guard.assertHeld();
        if (provider instanceof LocalStorageProvider) {
          await provider.existingPath(upload.folder);
          return null;
        }
        // Recover an uncertain CreateMultipartUpload acknowledgement using our unique managed key.
        const existing = await provider.findUploads(upload.key, guard.signal);
        const selected = existing.shift();
        for (const other of existing) {
          await guard.assertHeld();
          await provider.abortUpload(upload.key, other, guard.signal);
        }
        await guard.assertHeld();
        return (
          selected ??
          provider.startUpload(
            upload.key,
            videoFormat(upload.originalName).mime,
            upload.id,
            guard.signal,
          )
        );
      });
      await guard.assertHeld();
      return await this.db.uploadSession.update({
        where: { id: upload.id, status: "UPLOADING" },
        data: { initialized: true, uploadId, error: null },
        include,
      });
    } catch (error) {
      // Only re-arm durable cleanup; never delete anything after an uncertain provider/DB acknowledgement.
      await this.db.uploadSession
        .updateMany({
          where: { id: upload.id, status: { in: ["READY", "CANCELLED"] } },
          data: { cleanedAt: null },
        })
        .catch(() => undefined);
      throw error;
    }
  }

  async list(userId: string, watch: string[] = []) {
    // Poll database snapshots, not provider ListParts. Individual status/retry calls reconcile
    // before resuming. Include watched IDs so a transition to READY/ERROR is not missed.
    const [active, watched] = await Promise.all([
      this.db.uploadSession.findMany({
        where: { userId, status: { in: ["UPLOADING", "QUEUED", "PROCESSING"] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
        include,
      }),
      watch.length ? this.db.uploadSession.findMany({
        where: { userId, id: { in: watch.map((id) => id.toLowerCase()) } },
        include,
      }) : [],
    ]);
    return [...new Map([...active, ...watched].map((upload) => [upload.id, upload])).values()]
      .map((upload) => this.snapshot(upload));
  }

  async history(userId: string, { q, status, kind, mode, page, pageSize }: UploadHistoryQuery) {
    const uuid = z.uuid().safeParse(q);
    const filter = q.replace(/[\\%_]/g, "\\$&");
    const where: Prisma.UploadSessionWhereInput = {
      userId, status, kind, mode,
      OR: q ? [
        { originalName: { contains: filter, mode: "insensitive" } },
        ...(uuid.success ? [{ id: uuid.data.toLowerCase() }] : []),
      ] : undefined,
    };
    const total = await this.db.uploadSession.count({ where });
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(page, pages);
    const rows = total ? await this.db.uploadSession.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, originalName: true, status: true, kind: true, mode: true,
        size: true, error: true, createdAt: true, updatedAt: true,
      },
    }) : [];
    return { items: rows.map((row) => ({ ...row, size: row.size.toString() })), total, page: currentPage, pages, pageSize };
  }

  async status(userId: string, id: string) {
    id = id.toLowerCase();
    const current = await this.require(userId, id);
    // Monitoring must not wait behind a large transfer or ffprobe. Stable manifests are historical
    // confirmations; their multipart ID may already be consumed by an in-flight completion.
    if (
      current.sourceComplete ||
      ["QUEUED", "PROCESSING", "READY", "CANCELLED"].includes(current.status)
    )
      return this.snapshot(current);
    return this.locks.run(
      id,
      async (guard) => {
        const upload = await this.require(userId, id);
        return this.snapshot(await this.reconcile(upload, guard));
      },
      undefined,
      async () => this.snapshot(await this.require(userId, id)),
    );
  }

  private snapshot(upload: Upload) {
    return {
      id: upload.id,
      status: upload.status,
      mode: upload.mode,
      partSize: upload.partSize,
      size: upload.size.toString(),
      storageId: upload.storageId,
      targetId: upload.targetId,
      kind: upload.kind,
      folder: upload.folder,
      originalName: upload.originalName,
      lastModified: upload.lastModified == null ? null : Number(upload.lastModified),
      hasBrowserInspection: Boolean(upload.browserInspection),
      parts: upload.parts.map(({ number, size, checksum }) => ({ number, size, checksum })),
      error: upload.error,
      createdAt: upload.createdAt,
      updatedAt: upload.updatedAt,
      expiresAt: upload.expiresAt,
    };
  }

  private async recoverLegacySource(upload: Upload, guard: UploadOperationGuard) {
    if (!upload.legacy || upload.sourceComplete || ["CANCELLED", "READY"].includes(upload.status))
      return upload;
    const complete = await this.storage.operateUploadRecovery(upload.storageId, (provider) =>
      provider instanceof LocalStorageProvider
        ? provider.managedExists(upload.key, Number(upload.size))
        : provider.completedUpload(upload.key, upload.id, Number(upload.size), true, guard.signal),
    );
    if (complete) {
      await guard.assertHeld();
      return this.db.uploadSession.update({
        where: { id: upload.id, status: upload.status },
        data: { sourceComplete: true, status: "ERROR", error: "UPLOAD_RECOVERED_SOURCE" },
        include,
      });
    }
    return upload;
  }

  private async reconcile(upload: Upload, guard: UploadOperationGuard) {
    upload = await this.recoverLegacySource(upload, guard);
    if (
      upload.sourceComplete ||
      ["READY", "CANCELLED"].includes(upload.status) ||
      !upload.initialized
    )
      return upload;
    const invalid: number[] = [];
    await this.storage.operateUploadRecovery(upload.storageId, async (provider) => {
      if (provider instanceof LocalStorageProvider) {
        for (const part of upload.parts) {
          if (!(await provider.partExists(upload.id, part.number, part.size)))
            invalid.push(part.number);
        }
      } else if (upload.uploadId) {
        if (
          await provider.completedUpload(
            upload.key,
            upload.id,
            Number(upload.size),
            upload.legacy,
            guard.signal,
          )
        ) {
          await guard.assertHeld();
          upload = await this.db.uploadSession.update({
            where: { id: upload.id, status: upload.status },
            data: { sourceComplete: true },
            include,
          });
          return;
        }
        let remote: Awaited<ReturnType<S3StorageProvider["listParts"]>>;
        try {
          remote = await provider.listParts(upload.key, upload.uploadId, guard.signal);
        } catch (error) {
          if (!(error instanceof Error) || error.name !== "NoSuchUpload") throw error;
          await guard.assertHeld();
          upload = await this.db.uploadSession.update({
            where: { id: upload.id, status: upload.status },
            data: { initialized: false, uploadId: null },
            include,
          });
          remote = [];
        }
        for (const part of upload.parts) {
          const actual = remote.find((item) => item.number === part.number);
          if (
            !actual ||
            actual.size !== part.size ||
            actual.etag !== part.etag ||
            (provider.supportsPartChecksums() && actual.checksum !== part.checksum)
          )
            invalid.push(part.number);
        }
      }
    });
    if (invalid.length) {
      await guard.assertHeld();
      await this.db.uploadPart.deleteMany({
        where: { sessionId: upload.id, number: { in: invalid } },
      });
      upload.parts = upload.parts.filter((part) => !invalid.includes(part.number));
    }
    return upload;
  }

  private writable(upload: Upload) {
    if (upload.status !== "UPLOADING" || upload.expiresAt <= new Date() || upload.sourceComplete)
      throw new ConflictException("UPLOAD_NOT_WRITABLE");
  }

  private length(upload: Upload, number: number) {
    const length = Math.min(upload.partSize, Number(upload.size) - (number - 1) * upload.partSize);
    if (!Number.isInteger(number) || number < 1 || number > 1024 || length <= 0)
      throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
    return length;
  }

  async sign(userId: string, id: string, number: number, checksum?: string) {
    id = id.toLowerCase();
    return this.locks.run(id, async (guard) => {
      let upload = await this.require(userId, id);
      this.writable(upload);
      if (!upload.initialized) upload = await this.initialize(upload, guard);
      const length = this.length(upload, number);
      if (!upload.uploadId) throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
      if (!checksum) throw new UnprocessableEntityException("UPLOAD_INVALID_CHECKSUM");
      this.checkPartIdentity(upload, number, checksum);
      const uploadId = upload.uploadId;
      const url = await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (!(provider instanceof S3StorageProvider))
          throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
        return provider.signPart(upload.key, uploadId, number, length, checksum);
      });
      await guard.assertHeld();
      await this.touch(upload.id);
      return { url };
    });
  }

  async confirm(userId: string, id: string, number: number, checksum: string) {
    id = id.toLowerCase();
    return this.locks.run(id, async (guard) => {
      const upload = await this.require(userId, id);
      this.writable(upload);
      const length = this.length(upload, number);
      if (!upload.uploadId) throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
      this.checkPartIdentity(upload, number, checksum);
      const uploadId = upload.uploadId;
      const part = await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (!(provider instanceof S3StorageProvider))
          throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
        const remote = (await provider.listParts(upload.key, uploadId, guard.signal)).find(
          (item) => item.number === number,
        );
        if (
          !remote ||
          remote.size !== length ||
          (provider.supportsPartChecksums() && remote.checksum !== checksum)
        )
          throw new UnprocessableEntityException("UPLOAD_CHECKSUM_MISMATCH");
        return remote;
      });
      await guard.assertHeld();
      await this.savePart(upload.id, number, length, checksum, part.etag);
      return this.snapshot(await this.require(userId, id));
    });
  }

  async localPart(userId: string, id: string, number: number, stream: Request) {
    id = id.toLowerCase();
    const checksum = checksumInput.safeParse(stream.headers["x-upload-checksum"]);
    if (!checksum.success) throw new UnprocessableEntityException("UPLOAD_INVALID_CHECKSUM");
    return this.locks.run(id, async (guard) => {
      let upload = await this.require(userId, id);
      this.writable(upload);
      if (!upload.initialized) upload = await this.initialize(upload, guard);
      const length = this.length(upload, number);
      this.binaryRequest(stream, length);
      if (upload.mode !== "local") throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
      this.checkPartIdentity(upload, number, checksum.data);
      await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (!(provider instanceof LocalStorageProvider))
          throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
        await provider.writePart(id, number, stream, length, checksum.data, guard);
      });
      await guard.assertHeld();
      await this.savePart(id, number, length, checksum.data);
      return this.snapshot(await this.require(userId, id));
    });
  }

  private checkPartIdentity(upload: Upload, number: number, checksum: string) {
    const saved = upload.parts.find((part) => part.number === number);
    if (saved && saved.checksum !== checksum) throw new ConflictException("UPLOAD_PART_CONFLICT");
  }

  private binaryRequest(stream: Request, length: number) {
    if (
      stream.headers["content-type"] !== "application/octet-stream" ||
      (stream.headers["content-length"] != null &&
        stream.headers["content-length"] !== String(length))
    )
      throw new UnprocessableEntityException("UPLOAD_INVALID_SIZE");
  }

  private touch(id: string) {
    return this.db.uploadSession.update({ where: { id }, data: { expiresAt: this.expiresAt() } });
  }

  private async savePart(
    sessionId: string,
    number: number,
    size: number,
    checksum: string,
    etag: string | null = null,
  ) {
    await this.db.$transaction([
      this.db.uploadPart.upsert({
        where: { sessionId_number: { sessionId, number } },
        create: { sessionId, number, size, checksum, etag },
        update: { size, checksum, etag },
      }),
      this.touch(sessionId),
    ]);
  }

  /** Legacy single PUT remains compatible, but inspection is now queued, not HTTP-bound. */
  async local(userId: string, id: string, stream: Request) {
    id = id.toLowerCase();
    await this.locks.run(id, async (guard) => {
      let upload = await this.require(userId, id);
      this.writable(upload);
      if (!upload.initialized) upload = await this.initialize(upload, guard);
      this.binaryRequest(stream, Number(upload.size));
      if (upload.mode !== "local") throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
      await this.storage.operateSaved(upload.storageId, async (provider) => {
        if (!(provider instanceof LocalStorageProvider))
          throw new UnprocessableEntityException("UPLOAD_INVALID_PART");
        let number = 1;
        let total = 0;
        let offset = 0;
        let buffered = Buffer.allocUnsafe(this.length(upload, number));
        for await (const chunk of stream) {
          total += chunk.length;
          if (total > Number(upload.size))
            throw new UnprocessableEntityException("UPLOAD_INVALID_SIZE");
          let cursor = 0;
          while (cursor < chunk.length) {
            const copied = Math.min(buffered.length - offset, chunk.length - cursor);
            chunk.copy(buffered, offset, cursor, cursor + copied);
            cursor += copied;
            offset += copied;
            if (offset !== buffered.length) continue;
            const checksum = createHash("sha256").update(buffered).digest("hex");
            this.checkPartIdentity(upload, number, checksum);
            await provider.writePart(
              id,
              number,
              Readable.from([buffered]),
              buffered.length,
              checksum,
              guard,
            );
            await guard.assertHeld();
            await this.savePart(id, number++, buffered.length, checksum);
            offset = 0;
            if ((number - 1) * upload.partSize < Number(upload.size))
              buffered = Buffer.allocUnsafe(this.length(upload, number));
          }
        }
        if (total !== Number(upload.size))
          throw new UnprocessableEntityException("UPLOAD_INVALID_SIZE");
      });
    });
    return this.complete(userId, id);
  }

  private allParts(upload: Upload) {
    const count = Math.ceil(Number(upload.size) / upload.partSize);
    return (
      upload.parts.length === count &&
      upload.parts.every(
        (part, index) =>
          part.number === index + 1 && part.size === this.length(upload, part.number),
      )
    );
  }

  async complete(userId: string, id: string) {
    id = id.toLowerCase();
    return this.locks.run(id, async (guard) => {
      let upload = await this.require(userId, id);
      if (["QUEUED", "PROCESSING", "READY"].includes(upload.status)) return this.snapshot(upload);
      if (upload.status !== "UPLOADING") throw new ConflictException("UPLOAD_NOT_WRITABLE");
      this.writable(upload);
      upload = await this.reconcile(upload, guard);
      if (!this.allParts(upload)) throw new ConflictException("UPLOAD_INCOMPLETE");
      await guard.assertHeld();
      // This committed state IS the outbox. A running dispatcher always re-publishes it.
      upload = await this.db.uploadSession.update({
        where: { id, status: "UPLOADING" },
        data: { status: "QUEUED", error: null, expiresAt: this.expiresAt() },
        include,
      });
      return this.snapshot(upload);
    });
  }

  async retry(userId: string, id: string) {
    id = id.toLowerCase();
    return this.locks.run(id, async (guard) => {
      let upload = await this.require(userId, id);
      if (["QUEUED", "PROCESSING", "READY"].includes(upload.status)) return this.snapshot(upload);
      if (upload.status !== "ERROR") throw new ConflictException("UPLOAD_NOT_RETRYABLE");
      upload = await this.reconcile(upload, guard);
      await guard.assertHeld();
      // Missing provider parts must be resendable, never strand a failed session.
      const status = !upload.sourceComplete && !this.allParts(upload) ? "UPLOADING" : "QUEUED";
      return this.snapshot(
        await this.db.uploadSession.update({
          where: { id, status: "ERROR" },
          data: { status, error: null, expiresAt: this.expiresAt() },
          include,
        }),
      );
    });
  }

  async abort(userId: string, id: string) {
    id = id.toLowerCase();
    await this.locks.run(id, async (guard) => {
      const upload = await this.require(userId, id);
      const file = await this.db.mediaFile.findUnique({
        where: { storageId_key: { storageId: upload.storageId, key: upload.key } },
      });
      if (upload.status === "READY" || file?.status === "READY") return;
      await guard.assertHeld();
      // Commit cancellation BEFORE cleanup. An ambiguous commit never triggers deletion here.
      await this.db.$transaction([
        this.db.uploadSession.update({
          where: { id, status: { not: "READY" } },
          data: { status: "CANCELLED", error: null },
        }),
        this.db.mediaFile.updateMany({
          where: { storageId: upload.storageId, key: upload.key, status: { not: "READY" } },
          data: { status: "DISABLED", deleted: true, deletedAt: new Date() },
        }),
      ]);
    });
  }

  /** Called only by the separate durable worker; every external effect holds the same lock as HTTP. */
  async process(id: string, signal?: AbortSignal) {
    id = id.toLowerCase();
    return this.locks.run(
      id,
      async (guard) => {
        let upload = await this.db.uploadSession.findUnique({ where: { id }, include });
        if (!upload) return;
        const fileWhere = { storageId: upload.storageId, key: upload.key };
        const file = await this.db.mediaFile.findUnique({ where: { storageId_key: fileWhere } });
        // Also protects a READY commit whose acknowledgement was lost.
        if (file?.status === "READY" && !file.deleted) {
          await guard.assertHeld();
          upload = await this.db.uploadSession.update({
            where: { id },
            data: { status: "READY", sourceComplete: true },
            include,
          });
        }
        const needsCleanup = () =>
          !upload!.cleanedAt ||
          (upload!.mode === "multipart" &&
            upload!.cleanedAt.getTime() <= Date.now() - cleanupRecheckMs);
        if (upload.status === "READY") {
          if (needsCleanup()) {
            await this.storage.operateUploadRecovery(upload.storageId, async (provider) => {
              await guard.assertHeld();
              if (provider instanceof LocalStorageProvider) await provider.discardParts(id);
              else {
                // Also catches duplicate creates from a lost SDK CreateMultipartUpload acknowledgement.
                for (const pending of await provider.findUploads(upload!.key, guard.signal)) {
                  await guard.assertHeld();
                  await provider.abortUpload(upload!.key, pending, guard.signal);
                }
              }
            });
            await guard.assertHeld();
            await this.db.uploadSession.update({
              where: { id, status: "READY" },
              data: { cleanedAt: new Date() },
            });
          }
          return;
        }
        upload = await this.recoverLegacySource(upload, guard);
        if (
          (upload.status === "UPLOADING" ||
            (upload.status === "ERROR" && !upload.sourceComplete && !this.allParts(upload))) &&
          upload.expiresAt <= new Date()
        ) {
          await guard.assertHeld();
          upload = await this.db.uploadSession.update({
            where: { id, status: upload.status },
            data: { status: "CANCELLED" },
            include,
          });
        }
        if (upload.status === "CANCELLED") {
          if (needsCleanup()) {
            await this.storage.operateUploadRecovery(upload.storageId, async (provider) => {
              if (provider instanceof S3StorageProvider) {
                const pending = new Set(await provider.findUploads(upload!.key, guard.signal));
                if (upload!.uploadId) pending.add(upload!.uploadId);
                for (const uploadId of pending) {
                  await guard.assertHeld();
                  await provider.abortUpload(upload!.key, uploadId, guard.signal);
                }
              } else {
                await guard.assertHeld();
                await provider.discardParts(id);
                await provider.discardAssemblies(id, upload!.key, guard);
              }
              await guard.assertHeld();
              if (provider instanceof S3StorageProvider)
                await provider.discardManaged(upload!.key, guard.signal);
              else await provider.discardManaged(upload!.key);
            });
            await guard.assertHeld();
            await this.db.$transaction([
              this.db.uploadSession.update({
                where: { id, status: "CANCELLED" },
                data: { cleanedAt: new Date(), deleted: true, deletedAt: new Date() },
              }),
              this.db.mediaFile.updateMany({
                where: { ...fileWhere, status: { not: "READY" } },
                data: { status: "DISABLED", deleted: true, deletedAt: new Date() },
              }),
            ]);
          }
          return;
        }
        if (upload.status === "UPLOADING") {
          if (!upload.initialized) await this.initialize(upload, guard);
          return;
        }
        if (!["QUEUED", "PROCESSING", "ERROR"].includes(upload.status)) return;
        let stage: ProcessingStage = "prepare";
        const localProbe: { file?: UploadProbeFile } = {};
        const discardProbe = async () => {
          const file = localProbe.file;
          delete localProbe.file;
          if (file && !(await file.dispose()))
            this.logger.warn(`Upload probe cleanup failed: uploadId=${id}`);
        };
        const stagingUnavailable = (reason: "UNAVAILABLE" | "WRITE_FAILED" | "FINALIZE_FAILED") =>
          this.logger.warn(`Upload probe staging unavailable: uploadId=${id} reason=${reason}`);
        try {
          await guard.assertHeld();
          upload = await this.db.uploadSession.update({
            where: { id, status: { in: ["QUEUED", "PROCESSING", "ERROR"] } },
            data: { status: "PROCESSING", error: null },
            include,
          });
          await this.db.mediaFile.updateMany({
            where: { ...fileWhere, status: { not: "READY" }, deleted: false },
            data: { status: "PROCESSING" },
          });
          if (!upload.sourceComplete) {
            stage = "finalize";
            const current = upload;
            await this.storage.operateUploadRecovery(upload.storageId, async (provider) => {
              if (provider instanceof S3StorageProvider) {
                // HEAD FIRST: CompleteMultipartUpload may have succeeded before an acknowledgement was lost.
                if (
                  !(await provider.completedUpload(
                    current.key,
                    id,
                    Number(current.size),
                    current.legacy,
                    guard.signal,
                  ))
                ) {
                  if (!current.uploadId || !this.allParts(current))
                    throw new Error("Incomplete upload");
                  await guard.assertHeld();
                  await provider.completeUpload(
                    current.key,
                    current.uploadId,
                    Number(current.size),
                    current.partSize,
                    current.parts,
                    guard.signal,
                  );
                }
              } else {
                if (!this.allParts(current)) throw new Error("Incomplete upload");
                await provider.publishParts(id, current.key, current.parts, guard);
              }
            });
            await guard.assertHeld();
            upload = await this.db.uploadSession.update({
              where: { id, status: "PROCESSING" },
              data: { sourceComplete: true },
              include,
            });
          }
          stage = "verify";
          if (!upload.legacy && !this.allParts(upload)) throw new Error("Incomplete multipart manifest");
          const parsedBrowser = browserInspectionSchema.safeParse(upload.browserInspection);
          const browser = parsedBrowser.success ? parsedBrowser.data : undefined;
          // B2 normally relies on provider ETags, the confirmed manifest and a final HEAD.
          // Re-reading all bytes for independent SHA-256 verification is opt-in.
          if (!upload.legacy && upload.mode === "multipart" && this.environment.UPLOAD_B2_FULL_VERIFICATION) {
            const verificationSource = upload;
            await this.storage.operateUploadRecovery(upload.storageId, async (provider) => {
              if (!(provider instanceof S3StorageProvider) || provider.supportsPartChecksums()) return;
              if (!browser) {
                localProbe.file = await this.probeStaging.open(verificationSource.size);
                if (!localProbe.file) stagingUnavailable("UNAVAILABLE");
              }
              await provider.verifyUploadParts(
                verificationSource.key,
                Number(verificationSource.size),
                verificationSource.partSize,
                verificationSource.parts,
                guard.signal,
                localProbe.file && (async (chunk, position) => {
                  try {
                    await localProbe.file?.write(chunk, position);
                  } catch {
                    stagingUnavailable("WRITE_FAILED");
                    await discardProbe();
                  }
                }),
              );
            });
          }
          stage = "inspect";
          if (localProbe.file) {
            try {
              await localProbe.file.finish(upload.size);
            } catch {
              stagingUnavailable("FINALIZE_FAILED");
              await discardProbe();
            }
          }
          guard.signal.throwIfAborted();
          if (localProbe.file) this.logger.log(`Upload inspecting verified local copy: uploadId=${id}`);
          const inspection = await this.imports.inspectSource(upload.storageId, upload.key, {
            id: upload.id,
            size: upload.size,
            legacy: upload.legacy,
            browser,
            verifiedLocalPath: localProbe.file?.path,
          });
          if (inspection.size !== upload.size) throw new Error("Upload size mismatch");
          stage = "publish";
          await guard.assertHeld();
          await this.db.$transaction([
            this.db.mediaFile.update({
              where: { storageId_key: fileWhere, status: "PROCESSING", deleted: false },
              data: { ...inspection, status: "READY" },
            }),
            this.db.uploadSession.update({
              where: { id, status: "PROCESSING" },
              data: { status: "READY", error: null },
            }),
          ]);
          // Cleanup is a separate dispatch AFTER the READY commit has been observed, never in a catch.
        } catch (error) {
          const range = error instanceof B2RangeVerificationError
            ? ` part=${error.part} phase=${error.phase} receivedBytes=${error.receivedBytes} expectedBytes=${error.expectedBytes}${error.requestId ? ` requestId=${error.requestId}` : ""}`
            : "";
          this.logger.warn(
            `Upload processing failed: uploadId=${upload.id} mode=${upload.mode} stage=${stage} reason=${processingFailureReason(error)} sourceComplete=${upload.sourceComplete}${range}`,
          );
          await guard.assertHeld();
          await this.db.uploadSession.updateMany({
            where: { id, status: "PROCESSING" },
            data: { status: "ERROR", error: "UPLOAD_PROCESSING_FAILED" },
          });
          await this.db.mediaFile.updateMany({
            where: { ...fileWhere, status: "PROCESSING", deleted: false },
            data: { status: "ERROR" },
          });
          // Complete sources and manifests survive inspection/DB failure for explicit or queue retry.
          throw error;
        } finally {
          await discardProbe();
        }
      },
      signal,
    );
  }

  private async require(userId: string, id: string) {
    const upload = await this.db.uploadSession.findFirst({ where: { id, userId }, include });
    if (!upload) throw new NotFoundException("NOT_FOUND");
    return upload;
  }

  private async target({ kind, targetId }: Input) {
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
