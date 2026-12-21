import { lstat } from "node:fs/promises";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import { LocalStorageProvider } from "../../storage/providers/local-storage.provider.js";
import { StorageService } from "../../storage/services/storage.service.js";
import { sourceLifetime } from "../utils/source-lifetime.js";

interface FileLocation {
  id: string;
  storageId: string;
  key: string;
  size: bigint;
  mimeType: string;
  inspection: unknown;
}
const audience = "zynema:local-stream:v1";
const streamClaims = z.object({ sub: z.uuid(), file: z.uuid() });

@Injectable()
export class PlaybackFileService {
  private readonly secret: Buffer;

  constructor(
    private readonly storage: StorageService,
    @Inject(ENVIRONMENT) env: Environment,
  ) {
    this.secret = Buffer.from(env.JWT_SECRET, "hex");
  }

  createSource(file: FileLocation, playbackId: string) {
    const expiresIn = sourceLifetime(file.inspection);
    return this.storage.operateSaved(file.storageId, async (provider) => {
      if (provider instanceof LocalStorageProvider) {
        const path = await provider.existingPath(file.key);
        const stat = await lstat(path, { bigint: true });
        if (!stat.isFile() || stat.size !== file.size) throw new ConflictException("FILE_CHANGED");
        const ticket = await new SignJWT({ file: file.id })
          .setProtectedHeader({ alg: "HS256" })
          .setSubject(playbackId)
          .setAudience(audience)
          .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
          .sign(this.secret);
        return { url: `/api/streaming/local?ticket=${encodeURIComponent(ticket)}`, expiresIn };
      }
      const stat = await provider.stat(file.key);
      if (!stat.ContentLength || BigInt(stat.ContentLength) !== file.size)
        throw new ConflictException("FILE_CHANGED");
      return { url: await provider.playbackUrl(file.key, expiresIn), expiresIn };
    });
  }

  async verify(ticket: string) {
    try {
      const { payload } = await jwtVerify(ticket, this.secret, {
        algorithms: ["HS256"],
        audience,
        requiredClaims: ["exp", "sub", "file"],
      });
      return streamClaims.parse(payload);
    } catch {
      throw new NotFoundException("NOT_FOUND");
    }
  }

  async localPath(file: FileLocation) {
    return this.storage.operateSaved(file.storageId, (provider) => {
      if (!(provider instanceof LocalStorageProvider)) throw new NotFoundException("NOT_FOUND");
      return provider.existingPath(file.key);
    });
  }
}
