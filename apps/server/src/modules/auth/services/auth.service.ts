import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import type { changePasswordSchema, LoginInput } from "../schemas/auth.schemas.js";
import type { z } from "zod";
import { hashPassword, validatePassword, verifyPassword } from "../utils/password.js";
import type { AuthenticatedRequest } from "../utils/session-account.js";
import { SessionService } from "./session.service.js";

@Injectable()
export class AuthService {
  private readonly dummyHash = hashPassword("unused-account-timing-padding");

  constructor(
    private readonly db: PrismaService,
    private readonly sessions: SessionService,
  ) {}

  async login(input: LoginInput) {
    const user = await this.db.user.findFirst({
      where: { email: input.email, deleted: false, suspended: false },
      select: { id: true, passwordHash: true, expiresAt: true },
    });
    const valid = await verifyPassword(
      user?.passwordHash ?? (await this.dummyHash),
      input.password,
    );
    if (!valid || !user) throw new UnauthorizedException("INVALID_CREDENTIALS");
    // Reveal subscription state only after verifying the account's credentials.
    if (user.expiresAt && user.expiresAt <= new Date())
      throw new ForbiddenException("SUBSCRIPTION_EXPIRED");
    return this.sessions.create(user.id, input.device, user.passwordHash);
  }

  async changePassword(
    principal: AuthenticatedRequest["principal"],
    input: z.infer<typeof changePasswordSchema>,
  ) {
    const { account, sessionId } = principal;
    validatePassword(input.password, input.confirmation, account.email);
    const user = await this.db.user.findUniqueOrThrow({
      where: { id: account.id },
      select: { passwordHash: true },
    });
    if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new UnauthorizedException("INVALID_CREDENTIALS");
    }
    const passwordHash = await hashPassword(input.password);
    await this.db.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: { id: account.id, passwordHash: user.passwordHash },
        data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
      });
      if (changed.count !== 1) throw new UnauthorizedException("INVALID_CREDENTIALS");
      await tx.session.updateMany({
        where: { userId: account.id, id: { not: sessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return { ...account, mustChangePassword: false };
  }
}
