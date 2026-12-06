import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import type { Account } from "../utils/session-account.js";

const tokenIssuer = "zynema";
const accessAudience = "zynema:api:v1";
export const sessionExpiryMs = 30 * 24 * 60 * 60 * 1_000;
const claims = z.object({ sub: z.uuid(), sid: z.uuid() });

export function refreshSecret() {
  return randomBytes(32).toString("base64url");
}

export function digestRefresh(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

@Injectable()
export class SessionTokensService {
  private readonly key: Buffer;

  constructor(@Inject(ENVIRONMENT) environment: Environment) {
    this.key = Buffer.from(environment.JWT_SECRET, "hex");
  }

  async issue(account: Account, sessionId: string, refresh: string) {
    const accessToken = await new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuer(tokenIssuer)
      .setAudience(accessAudience)
      .setSubject(account.id)
      .setIssuedAt()
      .setExpirationTime("10m")
      .sign(this.key);
    return { account, accessToken, refreshToken: `${sessionId}.${refresh}` };
  }

  async claims(token: string) {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ["HS256"],
        issuer: tokenIssuer,
        audience: accessAudience,
        requiredClaims: ["exp", "sub", "sid"],
        typ: "JWT",
      });
      return claims.parse(payload);
    } catch {
      throw new UnauthorizedException("UNAUTHORIZED");
    }
  }
}
