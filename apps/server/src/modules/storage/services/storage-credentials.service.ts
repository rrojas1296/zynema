import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import { storageCredentialsSchema } from "../schemas/storage.schemas.js";
import type { StorageCredentials } from "../schemas/storage.schemas.js";

@Injectable()
export class StorageCredentialsService {
  private readonly key: Buffer;

  constructor(@Inject(ENVIRONMENT) environment: Environment) {
    this.key = Buffer.from(environment.STORAGE_ENCRYPTION_KEY, "hex");
  }

  seal(id: string, credentials: StorageCredentials) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, nonce);
    cipher.setAAD(Buffer.from(id));
    const encoded = Buffer.concat([
      cipher.update(JSON.stringify(credentials), "utf8"),
      cipher.final(),
    ]);
    return Buffer.concat([nonce, cipher.getAuthTag(), encoded]).toString("base64url");
  }

  open(id: string, encrypted: string): StorageCredentials {
    const bytes = Buffer.from(encrypted, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", this.key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(id));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    return storageCredentialsSchema.parse(JSON.parse(plaintext.toString("utf8")));
  }
}
