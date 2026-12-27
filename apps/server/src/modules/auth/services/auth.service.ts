import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";
import { BillingSettingsService } from "../../billing/services/billing-settings.service.js";
import { profileIdentity } from "../../profiles/utils/profile-identity.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import type { changePasswordSchema, LoginInput, RegisterInput } from "../schemas/auth.schemas.js";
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
    private readonly billingSettings: BillingSettingsService,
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
    // Pending/expired accounts can sign in to billing; content still requires activeAccount.
    return this.sessions.create(user.id, input.device, user.passwordHash);
  }

  async register(input: RegisterInput) {
    // Check the default-off gate before password work, and recheck under a shared lock.
    await this.billingSettings.requireRegistration();
    validatePassword(input.password, input.confirmation, input.email);
    const passwordHash = await hashPassword(input.password);
    let user: { id: string };
    try {
      user = await this.db.$transaction(async (tx) => {
        const settings = await this.billingSettings.requireRegistration(tx);
        const plan = input.planId
          ? settings.plans.find((plan) => plan.enabled && plan.id === input.planId)
          : undefined;
        if (input.planId && !plan) throw new BadRequestException("BILLING_OPTION_UNAVAILABLE");
        const created = await tx.user.create({
          data: {
            name: input.name,
            email: input.email,
            passwordHash,
            role: "USER",
            activationPending: true,
            requestedSubscriptionMonths: plan?.months ?? null,
            preferences: { create: {} },
            profiles: { create: profileIdentity({ name: input.name }) },
          },
          select: { id: true },
        });
        await tx.activityLog.create({
          data: { userId: created.id, subjectId: created.id, action: "USER_REGISTERED" },
        });
        return created;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
        throw new ConflictException("EMAIL_ALREADY_USED");
      throw error;
    }
    return this.sessions.create(user.id, input.device, passwordHash);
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
