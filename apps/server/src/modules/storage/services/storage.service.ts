import { randomUUID } from "node:crypto";
import {
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { LocalStorageProvider } from "../providers/local-storage.provider.js";
import { B2RangeVerificationError, S3StorageProvider } from "../providers/s3-storage.provider.js";
import { StorageCredentialsService } from "./storage-credentials.service.js";
import type { StorageCredentials, storageInputSchema } from "../schemas/storage.schemas.js";
import type { z } from "zod";

const publicFields = { id: true, name: true, type: true, enabled: true, createdAt: true } as const;
type Provider = LocalStorageProvider | S3StorageProvider;

@Injectable()
export class StorageService {
  constructor(
    private readonly db: PrismaService,
    private readonly encryption: StorageCredentialsService,
    @Inject(ENVIRONMENT) private readonly environment: Environment,
  ) {}

  prepare(input: z.infer<typeof storageInputSchema>) {
    const id = randomUUID();
    return {
      id,
      name: input.name,
      type: input.credentials.type,
      credentials: this.encryption.seal(id, input.credentials),
    };
  }

  async operate<T>(
    credentials: StorageCredentials,
    action: (provider: Provider) => Promise<T>,
  ): Promise<T> {
    const provider =
      credentials.type === "LOCAL"
        ? new LocalStorageProvider(credentials.root, this.environment.LOCAL_STORAGE_ROOTS)
        : new S3StorageProvider(credentials);
    try {
      return await action(provider);
    } catch (error) {
      // Only the worker runs B2 range verification, and its typed error is already sanitized.
      if (error instanceof HttpException || error instanceof B2RangeVerificationError) throw error;
      throw new UnprocessableEntityException("STORAGE_OPERATION_FAILED");
    } finally {
      if (provider instanceof S3StorageProvider) provider.destroy();
    }
  }

  async operateSaved<T>(id: string, action: (provider: Provider) => Promise<T>) {
    const storage = await this.db.storage.findFirst({
      where: { id, enabled: true, deleted: false },
      select: { credentials: true },
    });
    if (!storage) throw new NotFoundException("NOT_FOUND");
    return this.operate(this.encryption.open(id, storage.credentials), action);
  }

  // Recovery must still be able to clean up a disabled/soft-deleted storage.
  // This is internal only; user-facing creation/transfer uses operateSaved.
  async operateUploadRecovery<T>(id: string, action: (provider: Provider) => Promise<T>) {
    const storage = await this.db.storage.findUnique({ where: { id }, select: { credentials: true } });
    if (!storage) throw new NotFoundException("NOT_FOUND");
    return this.operate(this.encryption.open(id, storage.credentials), action);
  }

  list(query: { q: string; page: number; limit: number }) {
    const where = { deleted: false, name: { contains: query.q, mode: "insensitive" as const } };
    return this.db
      .$transaction([
        this.db.storage.findMany({
          where,
          select: publicFields,
          orderBy: [{ name: "asc" }, { id: "asc" }],
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
        this.db.storage.count({ where }),
      ])
      .then(([items, total]) => ({
        items,
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      }));
  }

  async create(input: z.infer<typeof storageInputSchema>) {
    await this.operate(input.credentials, (provider) => provider.testConnection());
    return this.db.storage.create({ data: this.prepare(input), select: publicFields });
  }

  async get(id: string) {
    const storage = await this.db.storage.findFirst({
      where: { id, deleted: false },
      select: publicFields,
    });
    if (!storage) throw new NotFoundException("NOT_FOUND");
    return storage;
  }

  async edit(
    id: string,
    input: { name?: string; enabled?: boolean; credentials?: StorageCredentials },
  ) {
    const existing = await this.get(id);
    const { credentials, ...data } = input;
    if (credentials) {
      const current = await this.db.storage.findFirstOrThrow({
        where: { id, deleted: false },
        select: { credentials: true },
      });
      const previous = this.encryption.open(id, current.credentials);
      if (
        credentials.type !== existing.type ||
        JSON.stringify(this.location(credentials)) !== JSON.stringify(this.location(previous))
      ) {
        throw new UnprocessableEntityException("STORAGE_LOCATION_IMMUTABLE");
      }
      await this.operate(credentials, (provider) => provider.testConnection());
    }
    const [updated] = await this.db.storage.updateManyAndReturn({
      where: { id, deleted: false },
      data: {
        ...data,
        credentials: credentials ? this.encryption.seal(id, credentials) : undefined,
      },
      select: publicFields,
    });
    if (!updated) throw new NotFoundException("NOT_FOUND");
    return updated;
  }

  async remove(id: string) {
    const result = await this.db.storage.updateMany({
      where: { id, deleted: false },
      data: { deleted: true, deletedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException("NOT_FOUND");
  }

  private location(credentials: StorageCredentials) {
    if (credentials.type === "LOCAL") return [credentials.type, credentials.root];
    return [
      credentials.type,
      credentials.region,
      credentials.bucket,
      credentials.prefix,
      credentials.type === "BACKBLAZE_B2" ? credentials.endpoint.replace(/\/$/, "") : null,
    ];
  }

  async scan(id: string, path: string) {
    const listed = await this.operateSaved(id, async (provider) => {
      const files = new Map<string, string | null>();
      let cursor: string | undefined;
      for (let page = 0; page < 20; page++) {
        const result = await provider.browse(path, "", cursor);
        for (const item of result.items) {
          if (item.kind === "file" && /\.(mp4|m4v|mov|mkv|webm)$/i.test(item.name))
            files.set(item.key, item.bytes);
        }
        if (!result.cursor) return { files, truncated: false };
        cursor = result.cursor;
      }
      return { files, truncated: true };
    });
    const prefix = path ? `${path}/` : "";
    const known = await this.db.mediaFile.findMany({
      where: {
        storageId: id,
        key: { startsWith: prefix },
        OR: [
          { key: { in: [...listed.files.keys()] } },
          { status: { in: ["READY", "MISSING"] }, deleted: false },
        ],
      },
      select: { id: true, key: true, size: true, status: true, deleted: true },
      take: 5000,
    });
    const sameDirectory = known.filter((file) => !file.key.slice(prefix.length).includes("/"));
    const registered = new Set(sameDirectory.map(({ key }) => key));
    const newFiles =
      known.length < 5000 ? [...listed.files.keys()].filter((key) => !registered.has(key)) : [];
    const missing = sameDirectory.filter(
      (file) =>
        !listed.truncated &&
        file.status === "READY" &&
        !file.deleted &&
        !listed.files.has(file.key),
    );
    const changed = sameDirectory.filter(
      (file) =>
        file.status === "READY" &&
        !file.deleted &&
        listed.files.has(file.key) &&
        file.size.toString() !== listed.files.get(file.key),
    );
    if (missing.length || changed.length)
      await this.db.mediaFile.updateMany({
        where: {
          id: { in: [...missing, ...changed].map(({ id }) => id) },
          status: "READY",
          deleted: false,
        },
        data: { status: "MISSING" },
      });
    return {
      newFiles,
      missing: missing.map(({ key }) => key),
      changed: changed.map(({ key }) => key),
      truncated: listed.truncated || known.length === 5000,
    };
  }
}
