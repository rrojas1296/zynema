import { ConflictException, Injectable } from "@nestjs/common";
import type { z } from "zod";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { hashPassword, validatePassword } from "../../auth/utils/password.js";
import { accountSelect } from "../../auth/utils/session-account.js";
import {
  digestRefresh,
  refreshSecret,
  sessionExpiryMs,
  SessionTokensService,
} from "../../auth/services/session-tokens.service.js";
import { profileIdentity } from "../../profiles/utils/profile-identity.js";
import { StorageService } from "../../storage/services/storage.service.js";
import type { setupSchema } from "../schemas/setup.schemas.js";

@Injectable()
export class SetupService {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: StorageService,
    private readonly tokens: SessionTokensService,
  ) {}

  async complete(input: z.infer<typeof setupSchema>) {
    const { admin, server, storage, device } = input;
    validatePassword(admin.password, admin.confirmation, admin.email);
    await this.storage.operate(storage.credentials, (provider) => provider.testConnection());
    const passwordHash = await hashPassword(admin.password);
    const secret = refreshSecret();
    const { account, sessionId, identity } = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(80671205)`;
      if (
        await tx.serverSettings.findUnique({ where: { singleton: true }, select: { id: true } })
      ) {
        throw new ConflictException("ALREADY_CONFIGURED");
      }
      const account = await tx.user.create({
        data: {
          name: admin.name,
          email: admin.email,
          passwordHash,
          role: "ROOT",
          passwordChangedAt: new Date(),
          preferences: { create: {} },
          profiles: { create: profileIdentity({ name: admin.name }) },
        },
        select: accountSelect,
      });
      const { id: deviceId } = await tx.device.create({
        data: { ...device, userId: account.id },
        select: { id: true },
      });
      const { id: sessionId } = await tx.session.create({
        data: {
          userId: account.id,
          deviceId,
          refreshHash: digestRefresh(secret),
          expiresAt: new Date(Date.now() + sessionExpiryMs),
        },
        select: { id: true },
      });
      const identity = await tx.serverSettings.create({
        data: server,
        select: { id: true, name: true, description: true, logo: true },
      });
      await tx.storage.create({ data: this.storage.prepare(storage) });
      return { account, sessionId, identity };
    });
    return {
      ...(await this.tokens.issue(account, sessionId, secret)),
      server: { ...identity, configured: true, product: "Zynema", apiVersion: 1 },
    };
  }
}
