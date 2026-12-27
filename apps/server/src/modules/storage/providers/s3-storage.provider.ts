import { createHash, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  ListPartsCommand,
  ListMultipartUploadsCommand,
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
  "ECONNABORTED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "ETIMEDOUT",
  "EPIPE",
  "ERR_STREAM_PREMATURE_CLOSE",
  "ERR_STREAM_DESTROYED",
  "UND_ERR_SOCKET",
  "ReadVerificationFailed",
]);
const logger = new Logger("StorageConnection");

function storageDiagnosticCode(error: unknown) {
  const details = error as (NodeJS.ErrnoException & { cause?: NodeJS.ErrnoException }) | undefined;
  return [details?.code, details?.cause?.code, error instanceof Error ? error.name : undefined]
    .find((code) => code && diagnosticCodes.has(code));
}

export class B2RangeVerificationError extends Error {
  constructor(
    readonly reason: string,
    readonly part: number,
    readonly phase: "request" | "headers" | "body",
    readonly receivedBytes: number,
    readonly expectedBytes: number,
    message = `Upload verification read failed: ${reason}`,
  ) {
    super(message);
  }
}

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

  private sendOptions(signal?: AbortSignal) {
    return {
      abortSignal: AbortSignal.any([AbortSignal.timeout(12_000), ...(signal ? [signal] : [])]),
    };
  }

  private async verifyStage<T>(stage: ConnectionStage, operation: () => Promise<T>) {
    try {
      return await operation();
    } catch (error) {
      const code = storageDiagnosticCode(error) ?? "UnknownError";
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

  async discardManaged(key: string, signal?: AbortSignal) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.config.bucket, Key: this.key(key) }),
      this.sendOptions(signal),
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

  stat(key: string, signal?: AbortSignal) {
    return this.client.send(
      new HeadObjectCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
      }),
      this.sendOptions(signal),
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

  async findUploads(key: string, signal?: AbortSignal) {
    const uploads: string[] = [];
    let keyMarker: string | undefined;
    let uploadIdMarker: string | undefined;
    do {
      const page = await this.client.send(
        new ListMultipartUploadsCommand({
          Bucket: this.config.bucket,
          Prefix: this.key(key),
          KeyMarker: keyMarker,
          UploadIdMarker: uploadIdMarker,
        }),
        this.sendOptions(signal),
      );
      for (const item of page.Uploads ?? []) {
        if (item.Key === this.key(key) && item.UploadId) uploads.push(item.UploadId);
      }
      keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined;
      uploadIdMarker = page.IsTruncated ? page.NextUploadIdMarker : undefined;
      if (page.IsTruncated && !keyMarker) throw new Error("Invalid multipart pagination");
    } while (keyMarker);
    return uploads;
  }

  async completedUpload(
    key: string,
    id: string,
    size: number,
    legacy = false,
    signal?: AbortSignal,
  ) {
    try {
      const object = await this.stat(key, signal);
      if (object.ContentLength !== size || (!legacy && object.Metadata?.["zynema-upload"] !== id))
        throw new Error("Existing upload object mismatch");
      return true;
    } catch (error) {
      if (error instanceof Error && ["NotFound", "NoSuchKey"].includes(error.name)) return false;
      throw error;
    }
  }

  supportsPartChecksums() {
    return this.config.type !== "BACKBLAZE_B2";
  }

  // B2 exposes ETags, not AWS additional SHA-256 checksums. Verify actual bytes
  // against the browser's SHA-256 manifest after completion, before publication.
  async verifyUploadParts(
    key: string,
    size: number,
    partSize: number,
    parts: { number: number; size: number; checksum: string }[],
    signal: AbortSignal,
  ) {
    if (this.supportsPartChecksums()) return;
    if (partSize < 1 || partSize > 64 * 1024 ** 2 || parts.length !== Math.ceil(size / partSize))
      throw new Error("Incomplete multipart manifest");
    const ordered = [...parts].sort((a, b) => a.number - b.number);
    for (let index = 0; index < ordered.length; index++) {
      signal.throwIfAborted();
      const part = ordered[index]!;
      const start = index * partSize;
      const length = Math.min(partSize, size - start);
      if (
        part.number !== index + 1 ||
        part.size !== length ||
        !/^[a-f0-9]{64}$/.test(part.checksum)
      )
        throw new Error("Unexpected multipart manifest");
      const timeout = AbortSignal.timeout(120_000);
      let phase: B2RangeVerificationError["phase"] = "request";
      let received = 0;
      let body: Readable | undefined;
      const failure = (reason: string, message?: string) =>
        new B2RangeVerificationError(reason, part.number, phase, received, length, message);
      try {
        const result = await this.client.send(
          new GetObjectCommand({
            Bucket: this.config.bucket,
            Key: this.key(key),
            Range: `bytes=${start}-${start + length - 1}`,
          }),
          { abortSignal: AbortSignal.any([signal, timeout]) },
        );
        phase = "headers";
        if (!(result.Body instanceof Readable))
          throw failure("INVALID_RANGE_RESPONSE", "Upload verification body missing");
        body = result.Body;
        if (
          result.ContentLength !== length ||
          result.ContentRange !== `bytes ${start}-${start + length - 1}/${size}`
        )
          throw failure("INVALID_RANGE_RESPONSE", "Upload verification range mismatch");
        phase = "body";
        const hash = createHash("sha256");
        for await (const chunk of body) {
          signal.throwIfAborted();
          received += chunk.length;
          if (received > length)
            throw failure("SIZE_MISMATCH", "Upload verification size mismatch");
          hash.update(chunk);
        }
        if (received !== length)
          throw failure("SIZE_MISMATCH", "Upload verification size mismatch");
        if (hash.digest("hex") !== part.checksum)
          throw failure("CHECKSUM_MISMATCH", "Upload verification checksum mismatch");
      } catch (error) {
        signal.throwIfAborted(); // Preserve cancellation and loss of ownership semantics.
        if (error instanceof B2RangeVerificationError) throw error;
        const status = error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
        const reason = timeout.aborted ? "RANGE_TIMEOUT"
          : typeof status === "number" && Number.isInteger(status) && status >= 300 && status <= 599
            ? `STORAGE_HTTP_${status}`
            : storageDiagnosticCode(error) ?? "RANGE_READ_FAILED";
        // Do not attach the raw SDK error: pg-boss persists the thrown error.
        throw failure(reason);
      } finally {
        body?.destroy();
      }
    }
  }

  async startUpload(key: string, mime: string, id?: string, signal?: AbortSignal) {
    const result = await this.client.send(
      new CreateMultipartUploadCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
        ContentType: mime,
        ChecksumAlgorithm: this.supportsPartChecksums() ? "SHA256" : undefined,
        Metadata: id ? { "zynema-upload": id } : undefined,
      }),
      this.sendOptions(signal),
    );
    if (!result.UploadId) throw new Error("Multipart not available");
    return result.UploadId;
  }

  signPart(key: string, uploadId: string, index: number, length: number, checksum?: string) {
    return getSignedUrl(
      this.client,
      new UploadPartCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
        UploadId: uploadId,
        PartNumber: index,
        ContentLength: length,
        ChecksumAlgorithm: this.supportsPartChecksums() ? "SHA256" : undefined,
        ChecksumSHA256:
          this.supportsPartChecksums() && checksum
            ? Buffer.from(checksum, "hex").toString("base64")
            : undefined,
      }),
      { expiresIn: 900, signableHeaders: new Set(["content-length"]) },
    );
  }

  async listParts(key: string, uploadId: string, signal?: AbortSignal) {
    const base = { Bucket: this.config.bucket, Key: this.key(key), UploadId: uploadId };
    const parts: { number: number; size: number; etag: string; checksum: string | null }[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.client.send(
        new ListPartsCommand({ ...base, PartNumberMarker: cursor }),
        this.sendOptions(signal),
      );
      for (const part of page.Parts ?? []) {
        if (!part.PartNumber || !part.ETag || !part.Size || part.PartNumber > 1024)
          throw new Error("Unexpected multipart manifest");
        parts.push({
          number: part.PartNumber,
          size: part.Size,
          etag: part.ETag,
          checksum: part.ChecksumSHA256
            ? Buffer.from(part.ChecksumSHA256, "base64").toString("hex")
            : null,
        });
      }
      const next = page.IsTruncated ? page.NextPartNumberMarker : undefined;
      if (page.IsTruncated && (!next || next === cursor))
        throw new Error("Invalid multipart pagination");
      cursor = next;
      if (parts.length > 1024) throw new Error("Unexpected multipart manifest");
    } while (cursor);
    return parts;
  }

  async completeUpload(
    key: string,
    uploadId: string,
    size: number,
    partSize: number,
    confirmed?: { number: number; size: number; checksum: string; etag: string | null }[],
    signal?: AbortSignal,
  ) {
    const parts = await this.listParts(key, uploadId, signal);
    if (parts.length !== Math.ceil(size / partSize))
      throw new Error("Incomplete multipart manifest");
    for (let index = 0; index < parts.length; index++) {
      const part = parts[index]!;
      const saved = confirmed?.find((item) => item.number === part.number);
      if (
        part.number !== index + 1 ||
        part.size !== Math.min(partSize, size - index * partSize) ||
        (confirmed &&
          (!saved ||
            saved.etag !== part.etag ||
            (this.supportsPartChecksums() && saved.checksum !== part.checksum)))
      )
        throw new Error("Unexpected multipart manifest");
    }
    await this.client.send(
      new CompleteMultipartUploadCommand({
        Bucket: this.config.bucket,
        Key: this.key(key),
        UploadId: uploadId,
        MultipartUpload: {
          Parts: parts.map((part) => ({
            PartNumber: part.number,
            ETag: part.etag,
            ChecksumSHA256:
              this.supportsPartChecksums() && part.checksum
                ? Buffer.from(part.checksum, "hex").toString("base64")
                : undefined,
          })),
        },
      }),
      this.sendOptions(signal),
    );
  }

  async abortUpload(key: string, uploadId: string, signal?: AbortSignal) {
    try {
      await this.client.send(
        new AbortMultipartUploadCommand({
          Bucket: this.config.bucket,
          Key: this.key(key),
          UploadId: uploadId,
        }),
        this.sendOptions(signal),
      );
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "NoSuchUpload") throw error;
    }
  }
}
