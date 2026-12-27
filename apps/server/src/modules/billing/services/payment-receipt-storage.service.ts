import { Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { ENVIRONMENT, type Environment } from "../../../config/environment.js";
import { maxEvidenceBytes, type ValidEvidence } from "../utils/evidence.js";

export const receiptFolder = "payment-receipts";
const inventorySchema = z.object({
  resources: z
    .array(
      z.object({
        public_id: z.string(),
        type: z.string(),
        resource_type: z.string(),
        created_at: z.string(),
      }),
    )
    .max(100),
  next_cursor: z.string().nullish(),
});
const ownedReceipt =
  /^payment-receipts\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const formats: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

@Injectable()
export class PaymentReceiptStorageService {
  private readonly logger = new Logger(PaymentReceiptStorageService.name);

  constructor(@Inject(ENVIRONMENT) private readonly environment: Environment) {}

  private credentials() {
    const env = this.environment;
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET)
      throw new ServiceUnavailableException("RECEIPTS_NOT_CONFIGURED");
    // Per-call credentials avoid mutating the SDK's shared global configuration.
    return {
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      signature_algorithm: "sha256" as const,
    };
  }

  async upload(evidence: ValidEvidence): Promise<string> {
    const credentials = this.credentials();
    const name = randomUUID();
    const publicId = `${receiptFolder}/${name}`;
    let deliveryType: "authenticated" | "private" | "upload" = "authenticated";
    const folder =
      this.environment.CLOUDINARY_FOLDER_MODE === "fixed"
        ? { folder: receiptFolder, public_id: name }
        : { asset_folder: receiptFolder, public_id: publicId };
    try {
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            ...credentials,
            ...folder,
            type: "authenticated",
            resource_type: "image",
            overwrite: false,
            allowed_formats: ["jpg", "png", "webp"],
            timeout: 20_000,
          },
          (error, result) =>
            error || !result
              ? reject(error ?? new Error("Missing upload result"))
              : resolve(result),
        );
        stream.on("error", reject);
        stream.end(evidence.bytes);
      });
      if (result.public_id === publicId && (result.type === "upload" || result.type === "private"))
        deliveryType = result.type;
      if (
        result.public_id !== publicId ||
        result.type !== "authenticated" ||
        result.resource_type !== "image" ||
        result.format !== formats[evidence.mime]
      )
        throw new Error("Unexpected receipt upload result");
      return publicId;
    } catch {
      // A timed-out upload may still exist upstream. Its predetermined ID permits cleanup.
      try {
        await this.destroyAsset(publicId, deliveryType);
      } catch {
        this.logger.warn(`Receipt upload cleanup deferred: ${publicId}`);
      }
      throw new ServiceUnavailableException("RECEIPT_UPLOAD_FAILED");
    }
  }

  async download(publicId: string, mime: string): Promise<Uint8Array> {
    if (!ownedReceipt.test(publicId) || !formats[mime])
      throw new ServiceUnavailableException("RECEIPT_DOWNLOAD_FAILED");
    const credentials = this.credentials();
    try {
      // Short-lived URL stays on the server; no provider URLs/signatures reach the client.
      const url = cloudinary.utils.private_download_url(publicId, formats[mime], {
        ...credentials,
        type: "authenticated",
        resource_type: "image",
        attachment: false,
        expires_at: Math.floor(Date.now() / 1000) + 60,
      });
      const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
      if (
        !response.ok ||
        !response.body ||
        response.headers.get("content-type")?.split(";")[0] !== mime
      ) {
        await response.body?.cancel();
        throw new Error("Invalid receipt response");
      }
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > maxEvidenceBytes) throw new Error("Oversize receipt response");
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => undefined);
      }
      if (!size) throw new Error("Empty receipt response");
      return Buffer.concat(chunks);
    } catch {
      throw new ServiceUnavailableException("RECEIPT_DOWNLOAD_FAILED");
    }
  }

  async listExpiredCandidates(before: Date, cursor?: string) {
    const credentials = this.credentials();
    try {
      // Cloudinary's own durable inventory also finds uploads completed after a timeout/crash.
      const result = inventorySchema.parse(
        await cloudinary.api.resources({
          ...credentials,
          resource_type: "image",
          type: "authenticated",
          prefix: `${receiptFolder}/`,
          max_results: 100,
          next_cursor: cursor,
          timeout: 20_000,
        }),
      );
      const publicIds = result.resources
        .filter(
          (asset) =>
            ownedReceipt.test(asset.public_id) &&
            asset.type === "authenticated" &&
            asset.resource_type === "image" &&
            Date.parse(asset.created_at) < before.getTime(),
        )
        .map((asset) => asset.public_id);
      return {
        publicIds,
        nextCursor: typeof result.next_cursor === "string" ? result.next_cursor : null,
      };
    } catch {
      throw new ServiceUnavailableException("RECEIPT_DELETE_FAILED");
    }
  }

  async destroy(publicId: string): Promise<void> {
    return this.destroyAsset(publicId, "authenticated");
  }

  private async destroyAsset(
    publicId: string,
    type: "authenticated" | "private" | "upload",
  ): Promise<void> {
    if (!ownedReceipt.test(publicId))
      throw new ServiceUnavailableException("RECEIPT_DELETE_FAILED");
    const credentials = this.credentials();
    try {
      const options = {
        ...credentials,
        type,
        resource_type: "image" as const,
        invalidate: true,
        timeout: 15_000,
      };
      const result = await cloudinary.uploader.destroy(publicId, options);
      // Already deleted is success, making cleanup safe to retry after a database failure.
      if (result.result !== "ok" && result.result !== "not found")
        throw new Error("Unexpected destroy result");
    } catch {
      throw new ServiceUnavailableException("RECEIPT_DELETE_FAILED");
    }
  }
}
