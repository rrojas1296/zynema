import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  ListPartsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ConflictException, Logger } from "@nestjs/common";
import type { StorageEntry, StorageProvider } from "../interfaces/storage-provider.js";
import type { StorageCredentials } from "../schemas/storage.schemas.js";

type RemoteCredentials = Exclude<StorageCredentials, { type: "LOCAL" }>;
type ConnectionStage = "list" | "write" | "read" | "delete";

const diagnosticCodes = new Set([
  "AccessDenied",
  "Forbidden",
  "InvalidAccessKeyId",
  "SignatureDoesNotMatch",
  "AuthorizationHeaderMalformed",
  "RequestTimeTooSkewed",
  "ExpiredToken",
  "NoSuchBucket",
  "NoSuchKey",
  "InvalidArgument",
  "InvalidRequest",
  "BadRequest",
  "NotImplemented",
  "MethodNotAllowed",
  "InternalError",
  "ServiceUnavailable",
  "SlowDown",
  "AbortError",
  "TimeoutError",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ReadVerificationFailed",
]);
const logger = new Logger("StorageConnection");

export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;

  constructor(private readonly config: RemoteCredentials) {
    this.client = new S3Client({
      region: config.region,
      endpoint: config.type === "BACKBLAZE_B2" ? config.endpoint : undefined,
      credentials: { accessKeyId: config.accessKey, secretAccessKey: config.secretKey },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      maxAttempts: 2,
    });
  }

  private key(path: string) {
    return this.config.prefix ? `${this.config.prefix}/${path}` : path;
  }

  private sendOptions() {
    return { abortSignal: AbortSignal.timeout(12_000) };
  }

  private async verifyStage<T>(stage: ConnectionStage, operation: () => Promise<T>) {
    try {
      return await operation();
    } catch (error) {
      const codes = [
        (error as NodeJS.ErrnoException | undefined)?.code,
        (error as { cause?: NodeJS.ErrnoException } | undefined)?.cause?.code,
        error instanceof Error ? error.name : undefined,
      ];
      const code = codes.find((value) => value && diagnosticCodes.has(value)) ?? "UnknownError";
      const status =
        error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
      // Never log the SDK message, stack, endpoint, object key, or request payload.
      logger.warn(
        `Storage connection check failed: provider=${this.config.type} stage=${stage} code=${code}${Number.isInteger(status) ? ` httpStatus=${status}` : ""}`,
      );
      throw error;
    }
  }

  async testConnection() {
    await this.verifyStage("list", () => this.browse("", ""));
    const target = { Bucket: this.config.bucket, Key: this.key(`.zynema-${randomUUID()}`) };
    const cleanup = () =>
      this.verifyStage("delete", () =>
        this.client.send(new DeleteObjectCommand(target), this.sendOptions()),
      );
    try {
      await this.verifyStage("write", () =>
        this.client.send(new PutObjectCommand({ ...target, Body: "zynema" }), this.sendOptions()),
      );
      await this.verifyStage("read", async () => {
        const object = await this.client.send(new GetObjectCommand(target), this.sendOptions());
        if ((await object.Body?.transformToString()) !== "zynema") {
          const error = new Error("Storage read verification failed");
          error.name = "ReadVerificationFailed";
          throw error;
        }
      });
    } catch (error) {
      await cleanup().catch(() => undefined);
      throw error;
    }
    await cleanup();
  }

  async discardManaged(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.config.bucket, Key: this.key(key) }),
      this.sendOptions(),
    );
  }

  async browse(path: string, search: string, cursor?: string) {
    const prefix = this.key(path ? `${path}/` : "");
    const response = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.config.bucket,
        Delimiter: "/",
        Prefix: prefix,
        MaxKeys: 100,
        ContinuationToken: cursor,
      }),
      this.sendOptions(),
    );
    const entries: StorageEntry[] = [];
    const relative = (key: string) =>
      key.slice(this.config.prefix ? this.config.prefix.length + 1 : 0);
    const query = search.toLowerCase();
    for (const { Prefix } of response.CommonPrefixes ?? []) {
      const name = Prefix?.slice(prefix.length, -1);
      if (Prefix && name && !name.startsWith("..") && name.toLowerCase().includes(query)) {
        entries.push({ name, key: relative(Prefix.slice(0, -1)), kind: "directory", bytes: null });
      }
    }
    for (const { Key, Size } of response.Contents ?? []) {
      const name = Key?.slice(prefix.length);
      if (Key && name && !name.startsWith("..") && name.toLowerCase().includes(query)) {
        entries.push({ name, key: relative(Key), kind: "file", bytes: Size?.toString() ?? null });
      }
    }
    return { items: entries, cursor: response.NextContinuationToken ?? null };
  }

  async createDirectory(path: string) {
    const Key = this.key(`${path}/`);
    const existing = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.config.bucket,
        Prefix: Key,
        MaxKeys: 1,
      }),
      this.sendOptions(),
    );
    if (existing.KeyCount) throw new ConflictException("DIRECTORY_EXISTS");
    await this.client.send(
      new PutObjectCommand({ Bucket: this.config.bucket, Key, Body: "" }),
      this.sendOptions(),
    );
  }

  stat(key: string) {
    return this.client.send(
      new HeadObjectCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
      }),
      this.sendOptions(),
    );
  }

  playbackUrl(key: string, expiresIn: number) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
      }),
      { expiresIn },
    );
  }

  destroy() {
    this.client.destroy();
  }

  async startUpload(key: string, mime: string) {
    const result = await this.client.send(
      new CreateMultipartUploadCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
        ContentType: mime,
      }),
      this.sendOptions(),
    );
    if (!result.UploadId) throw new Error("Multipart not available");
    return result.UploadId;
  }

  signPart(key: string, uploadId: string, index: number, length: number) {
    return getSignedUrl(
      this.client,
      new UploadPartCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
        UploadId: uploadId,
        PartNumber: index,
        ContentLength: length,
      }),
      { expiresIn: 900, signableHeaders: new Set(["content-length"]) },
    );
  }

  async completeUpload(key: string, uploadId: string, size: number, partSize: number) {
    const base = { Bucket: this.config.bucket, Key: this.key(key), UploadId: uploadId };
    const parts: { PartNumber: number; ETag: string }[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.client.send(
        new ListPartsCommand({ ...base, PartNumberMarker: cursor }),
        this.sendOptions(),
      );
      for (const part of page.Parts ?? []) {
        const number = parts.length + 1;
        const length = Math.min(partSize, size - (number - 1) * partSize);
        if (number !== part.PartNumber || !part.ETag || part.Size !== length || length <= 0) {
          throw new Error("Unexpected multipart manifest");
        }
        parts.push({ PartNumber: number, ETag: part.ETag });
      }
      cursor = page.IsTruncated ? page.NextPartNumberMarker : undefined;
    } while (cursor && parts.length <= 1024);
    if (parts.length !== Math.ceil(size / partSize))
      throw new Error("Incomplete multipart manifest");
    await this.client.send(
      new CompleteMultipartUploadCommand({ ...base, MultipartUpload: { Parts: parts } }),
      this.sendOptions(),
    );
  }

  async abortUpload(key: string, uploadId: string) {
    try {
      await this.client.send(
        new AbortMultipartUploadCommand({
          Bucket: this.config.bucket,
          Key: this.key(key),
          UploadId: uploadId,
        }),
        this.sendOptions(),
      );
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "NoSuchUpload") throw error;
    }
  }
}
