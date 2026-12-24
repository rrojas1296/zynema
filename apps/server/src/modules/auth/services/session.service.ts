import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { z } from "zod";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import type { DeviceInput } from "../schemas/auth.schemas.js";
import { accountSelect, activeAccount, activeSession } from "../utils/session-account.js";
import {
  digestRefresh,
  refreshSecret,
  sessionExpiryMs,
  SessionTokensService,
} from "./session-tokens.service.js";

function refreshCredential(token: string) {
  const [sessionId, secret, extra] = token.split(".");
  if (
    !z.uuid().safeParse(sessionId).success ||
    !/^[\w-]{43}$/.test(secret ?? "") ||
    extra !== undefined
  ) {
    throw new UnauthorizedException("UNAUTHORIZED");
  }
  return { id: sessionId, refreshHash: digestRefresh(secret) };
}

@Injectable()
export class SessionService {
  constructor(
    private readonly db: PrismaService,
    private readonly tokens: SessionTokensService,
  ) {}

  async create(userId: string, deviceInput: DeviceInput, expectedPasswordHash: string) {
    const secret = refreshSecret();
    const { account, sessionId } = await this.db.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      const user = await tx.user.findFirst({
        where: { id: userId, passwordHash: expectedPasswordHash, ...activeAccount(new Date()) },
        select: { ...accountSelect, maxDevices: true },
      });
      if (!user) throw new UnauthorizedException("INVALID_CREDENTIALS");
      const { maxDevices, ...account } = user;
      const deviceLimit = account.role === "ROOT" ? null : maxDevices;
      const device = await this.registerDevice(tx, userId, deviceLimit, deviceInput);
      const session = await tx.session.create({
        data: {
          userId,
          deviceId: device.id,
          refreshHash: digestRefresh(secret),
          expiresAt: new Date(Date.now() + sessionExpiryMs),
        },
        select: { id: true },
      });
      return { account, sessionId: session.id };
    });
    return this.tokens.issue(account, sessionId, secret);
  }

  async refresh(token: string) {
    const { session } = await this.refreshWithExpiry(token);
    return session;
  }

  async refreshWithExpiry(token: string) {
    const credential = refreshCredential(token);
    const next = refreshSecret();
    const now = new Date();
    // Refresh credentials may restore the read-only expired-subscription screen.
    // Content authorization still uses activeSession/activeAccount on every request.
    const where = {
      ...credential,
      ...activeSession(now),
      user: { deleted: false, suspended: false },
    };
    const { user, expiresAt } = await this.db.$transaction(async (tx) => {
      const session = await tx.session.findFirst({
        where,
        select: { user: { select: accountSelect }, deviceId: true, expiresAt: true },
      });
      if (!session) throw new UnauthorizedException("UNAUTHORIZED");
      const updated = await tx.session.updateMany({
        where,
        data: { refreshHash: digestRefresh(next) },
      });
      if (updated.count !== 1) throw new UnauthorizedException("UNAUTHORIZED");
      await tx.device.update({ where: { id: session.deviceId }, data: { lastSeenAt: now } });
      return session;
    });
    return { session: await this.tokens.issue(user, credential.id, next), expiresAt };
  }

  async revokeRefresh(token: string) {
    const credential = refreshCredential(token);
    await this.db.session.updateMany({
      where: { ...credential, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async authenticate(token: string, allowExpiredSubscription = false) {
    const { sub, sid } = await this.tokens.claims(token);
    const session = await this.db.session.findFirst({
      where: {
        id: sid,
        userId: sub,
        ...activeSession(new Date()),
        ...(allowExpiredSubscription ? { user: { deleted: false, suspended: false } } : {}),
      },
      select: { id: true, deviceId: true, user: { select: accountSelect } },
    });
    if (!session) throw new UnauthorizedException("UNAUTHORIZED");
    return { account: session.user, sessionId: session.id, deviceId: session.deviceId };
  }

  async revoke(sessionId: string) {
    await this.db.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async registerDevice(
    tx: Prisma.TransactionClient,
    userId: string,
    limit: number | null,
    input: DeviceInput,
  ) {
    const where = { userId_installationId: { userId, installationId: input.installationId } };
    if (limit !== null) {
      const current = await tx.device.findUnique({ where });
      if (!current || current.revokedAt || current.deleted) {
        const count = await tx.device.count({ where: { userId, revokedAt: null, deleted: false } });
        if (count >= limit) throw new ForbiddenException("DEVICE_LIMIT");
      }
    }
    const active = { revokedAt: null, deleted: false, deletedAt: null, lastSeenAt: new Date() };
    return tx.device.upsert({
      where,
      update: { ...input, ...active },
      create: { ...input, userId, ...active },
    });
  }

  private async lockAccount(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
  }
}
