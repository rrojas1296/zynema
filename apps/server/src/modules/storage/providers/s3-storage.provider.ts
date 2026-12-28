import { createHash, randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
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
const b2ReadRetryDelaysMs = [1_000, 2_000, 4_000] as const;
const b2RetryableReadErrors = new Set([
  "STORAGE_HTTP_503", "RANGE_TIMEOUT", "ECONNRESET", "ECONNABORTED", "ETIMEDOUT",
  "EPIPE", "ERR_STREAM_PREMATURE_CLOSE", "ERR_STREAM_DESTROYED", "UND_ERR_SOCKET",
]);

function safeStorageRequestId(value: string | undefined) {
  return value && /^[a-zA-Z0-9._-]{1,128}$/.test(value) ? value : undefined;
}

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
    readonly requestId?: string,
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
    writeChunk?: (chunk: Buffer, position: number) => Promise<void>,
  ) {
    if (this.supportsPartChecksums()) return;
    if (!Number.isSafeInteger(size) || size < 1 || !Number.isSafeInteger(partSize) ||
      partSize < 1 || partSize > 64 * 1024 ** 2 || parts.length !== Math.ceil(size / partSize))
      throw new Error("Incomplete multipart manifest");
    const ordered = [...parts].sort((a, b) => a.number - b.number);
    if (ordered.some((part, index) => part.number !== index + 1 ||
      part.size !== Math.min(partSize, size - index * partSize) || !/^[a-f0-9]{64}$/.test(part.checksum)))
      throw new Error("Unexpected multipart manifest");

    let nextPart = 0;
    let etag: string | undefined;
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      // Start with one full GET. Only resume inside the object if we can pin its ETag.
      if (!etag) nextPart = 0;
      const start = nextPart * partSize;
      const range = start ? `bytes=${start}-${size - 1}` : undefined;
      const idle = new AbortController();
      const readSignal = AbortSignal.any([signal, idle.signal]);
      // Bound stalled requests/reads, not the total duration of a healthy large stream.
      const watchdog = setTimeout(() => idle.abort(), 120_000).unref();
      let phase: B2RangeVerificationError["phase"] = "request";
      let received = 0;
      let requestId: string | undefined;
      let body: Readable | undefined;
      const stopBody = () => body?.destroy();
      const failure = (reason: string, message?: string) => {
        const part = ordered[Math.min(nextPart, ordered.length - 1)]!;
        return new B2RangeVerificationError(reason, part.number, phase, received, part.size, message, requestId);
      };
      let diagnostic: B2RangeVerificationError;
      try {
        const result = await this.client.send(new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: this.key(key),
          Range: range,
          IfMatch: range ? etag : undefined,
        }), { abortSignal: readSignal });
        phase = "headers";
        requestId = safeStorageRequestId(result.$metadata?.requestId);
        if (!(result.Body instanceof Readable))
          throw failure("INVALID_RANGE_RESPONSE", "Upload verification body missing");
        body = result.Body;
        readSignal.addEventListener("abort", stopBody, { once: true });
        readSignal.throwIfAborted();
        if (result.ContentLength !== size - start ||
          result.ContentRange !== (range ? `bytes ${start}-${size - 1}/${size}` : undefined) ||
          (range && result.ETag !== etag))
          throw failure("INVALID_RANGE_RESPONSE", "Upload verification response mismatch");
        etag = result.ETag;
        phase = "body";
        watchdog.refresh();
        let hash = createHash("sha256");
        let remaining = size - start;
        for await (const chunk of body) {
          readSignal.throwIfAborted();
          if (!Buffer.isBuffer(chunk) || chunk.length > remaining)
            throw failure("SIZE_MISMATCH", "Upload verification size mismatch");
          if (chunk.length) watchdog.refresh();
          const position = size - remaining;
          remaining -= chunk.length;
          for (let offset = 0; offset < chunk.length;) {
            const part = ordered[nextPart]!;
            const count = Math.min(part.size - received, chunk.length - offset);
            hash.update(chunk.subarray(offset, offset + count));
            offset += count;
            received += count;
            if (received === part.size) {
              if (hash.digest("hex") !== part.checksum)
                throw failure("CHECKSUM_MISMATCH", "Upload verification checksum mismatch");
              nextPart++;
              received = 0;
              if (nextPart < ordered.length) hash = createHash("sha256");
            }
          }
          if (writeChunk && chunk.length) await writeChunk(chunk, position);
        }
        readSignal.throwIfAborted();
        if (remaining !== 0)
          throw failure("SIZE_MISMATCH", "Upload verification size mismatch");
        return;
      } catch (error) {
        signal.throwIfAborted(); // Preserve cancellation and loss of ownership semantics.
        if (error instanceof B2RangeVerificationError) throw error;
        const metadata = error instanceof S3ServiceException ? error.$metadata : undefined;
        requestId = safeStorageRequestId(metadata?.requestId) ?? requestId;
        const status = metadata?.httpStatusCode;
        const reason = idle.signal.aborted ? "RANGE_TIMEOUT"
          : typeof status === "number" && Number.isInteger(status) && status >= 300 && status <= 599
            ? `STORAGE_HTTP_${status}`
            : storageDiagnosticCode(error) ?? "RANGE_READ_FAILED";
        // Do not attach the raw SDK error: pg-boss persists the thrown error.
        diagnostic = failure(reason);
      } finally {
        clearTimeout(watchdog);
        readSignal.removeEventListener("abort", stopBody);
        body?.destroy();
      }
      const retryDelay = b2ReadRetryDelaysMs[attempt];
      if (retryDelay === undefined || !b2RetryableReadErrors.has(diagnostic.reason)) throw diagnostic;
      // If the stream errored after its final byte, re-read the final part to require a clean EOF.
      nextPart = Math.min(nextPart, ordered.length - 1);
      await delay(retryDelay + Math.floor(Math.random() * 250), undefined, { signal });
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
