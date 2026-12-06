import { createHash, randomUUID } from "node:crypto";
import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { z } from "zod";
import { ENVIRONMENT, type Environment } from "../../../config/environment.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";

const maxBytes = 5 * 1024 * 1024;
const resultSchema = z.object({
  secure_url: z.url({ protocol: /^https$/ }),
  public_id: z.string(),
  resource_type: z.literal("image"),
  format: z.enum(["jpg", "jpeg", "png", "webp"]),
});

@Injectable()
export class ProfileAvatarService {
  constructor(@Inject(ENVIRONMENT) private readonly environment: Environment) {}

  async upload(request: AuthenticatedRequest) {
    const {
      CLOUDINARY_CLOUD_NAME: cloud,
      CLOUDINARY_API_KEY: key,
      CLOUDINARY_API_SECRET: secret,
    } = this.environment;
    if (!cloud || !key || !secret) throw new ServiceUnavailableException("AVATAR_NOT_CONFIGURED");
    const type = request.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type))
      throw new BadRequestException("INVALID_AVATAR");
    const length = request.get("content-length");
    if (length && (!/^\d+$/.test(length) || Number(length) > maxBytes))
      throw new PayloadTooLargeException("AVATAR_TOO_LARGE");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > maxBytes) throw new PayloadTooLargeException("AVATAR_TOO_LARGE");
      chunks.push(bytes);
    }
    const bytes = Buffer.concat(chunks);
    if (!this.matchesType(bytes, type)) throw new BadRequestException("INVALID_AVATAR");
    const publicId = `zynema/avatars/${request.principal.account.id}/${randomUUID()}`;
    const params = {
      allowed_formats: "jpg,png,webp",
      overwrite: "false",
      public_id: publicId,
      timestamp: String(Math.floor(Date.now() / 1000)),
      transformation: "c_limit,h_512,w_512",
    };
    const signed = Object.entries(params)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("&");
    const body = new FormData();
    for (const [name, value] of Object.entries(params)) body.set(name, value);
    body.set("api_key", key);
    body.set(
      "signature",
      createHash("sha256")
        .update(signed + secret)
        .digest("hex"),
    );
    body.set("file", new Blob([new Uint8Array(bytes)], { type }), "avatar");
    try {
      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
        method: "POST",
        body,
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error("Cloudinary upstream response");
      const image = resultSchema.parse(await response.json());
      const url = new URL(image.secure_url);
      if (
        image.public_id !== publicId ||
        url.hostname !== "res.cloudinary.com" ||
        !url.pathname.startsWith(`/${cloud}/image/upload/`)
      )
        throw new Error("Invalid Cloudinary response");
      return { url: image.secure_url };
    } catch {
      throw new BadGatewayException("AVATAR_UPLOAD_FAILED");
    }
  }

  private matchesType(bytes: Buffer, type: string) {
    if (type === "image/jpeg")
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (type === "image/png")
      return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return (
      bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }
}
