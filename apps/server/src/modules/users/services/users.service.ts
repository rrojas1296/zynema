import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { z } from "zod";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { hashPassword, validatePassword } from "../../auth/utils/password.js";
import type { Account } from "../../auth/utils/session-account.js";
import { profileIdentity } from "../../profiles/utils/profile-identity.js";
import { renewalExpiration } from "../utils/subscription.js";
import type {
  editUserSchema,
  newUserSchema,
  resetPasswordSchema,
} from "../schemas/users.schemas.js";

const fields = {
  id: true,
  name: true,
  email: true,
  role: true,
  suspended: true,
  activationPending: true,
  requestedSubscriptionMonths: true,
  expiresAt: true,
  maxProfiles: true,
  maxDevices: true,
  mustChangePassword: true,
  createdAt: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

function editable(actor: Account): Prisma.UserWhereInput {
  return actor.role === "ROOT" ? { role: { in: ["ADMIN", "USER"] } } : { role: "USER" };
}

@Injectable()
export class UsersService {
  constructor(private readonly db: PrismaService) {}

  async list(
    actor: Account,
    query: { q: string; page: number; limit: number; role?: "ADMIN" | "USER" },
    deleted = false,
  ) {
    const where: Prisma.UserWhereInput = {
      AND: [editable(actor), query.role ? { role: query.role } : {}],
      deleted,
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
      ],
    };
    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({
        where,
        select: fields,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        take: query.limit,
        skip: (query.page - 1) * query.limit,
      }),
      this.db.user.count({ where }),
    ]);
    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async get(actor: Account, id: string) {
    const user = await this.db.user.findFirst({
      where: { id, deleted: false, ...editable(actor) },
      select: fields,
    });
    if (!user) throw new NotFoundException("NOT_FOUND");
    return user;
  }

  async create(actor: Account, input: z.infer<typeof newUserSchema>) {
    this.checkNewRole(actor, input.role);
    const { password, confirmation, subscriptionMonths, ...data } = input;
    validatePassword(password, confirmation, data.email);
    const passwordHash = await hashPassword(password);
    try {
      return await this.db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            ...data,
            ...(subscriptionMonths === undefined
              ? {}
              : { expiresAt: renewalExpiration(null, subscriptionMonths) }),
            passwordHash,
            preferences: { create: {} },
            profiles: { create: profileIdentity({ name: data.name }) },
          },
          select: fields,
        });
        await tx.activityLog.create({
          data: { userId: actor.id, action: "USER_CREATED", subjectId: user.id },
        });
        return user;
      });
    } catch (error) {
      return this.handleEmailConflict(error);
    }
  }

  async edit(actor: Account, id: string, input: z.infer<typeof editUserSchema>) {
    this.checkNewRole(actor, input.role);
    const { subscriptionMonths, subscriptionOperationId, ...data } = input;
    try {
      return await this.update(
        actor,
        id,
        false,
        data,
        "USER_UPDATED",
        Boolean(input.suspended) || Boolean(input.expiresAt && input.expiresAt <= new Date()),
        subscriptionMonths,
        subscriptionOperationId,
      );
    } catch (error) {
      return this.handleEmailConflict(error);
    }
  }

  async reset(actor: Account, id: string, input: z.infer<typeof resetPasswordSchema>) {
    const user = await this.get(actor, id);
    validatePassword(input.password, input.confirmation, user.email);
    await this.update(
      actor,
      id,
      false,
      {
        passwordHash: await hashPassword(input.password),
        mustChangePassword: true,
        passwordChangedAt: new Date(),
      },
      "USER_PASSWORD_RESET",
      true,
    );
  }

  async remove(actor: Account, id: string) {
    await this.update(
      actor,
      id,
      false,
      { deleted: true, deletedAt: new Date() },
      "USER_DELETED",
      true,
    );
  }

  restore(actor: Account, id: string) {
    return this.update(
      actor,
      id,
      true,
      { deleted: false, deletedAt: null },
      "USER_RESTORED",
      false,
    );
  }

  private update(
    actor: Account,
    id: string,
    deleted: boolean,
    data: Prisma.UserUpdateManyMutationInput,
    action: string,
    revoke: boolean,
    subscriptionMonths?: number,
    subscriptionOperationId?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      if (subscriptionMonths !== undefined) {
        // Serialize read/add/write so concurrent renewals preserve both additions.
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id}::uuid FOR UPDATE`;
        const current = await tx.user.findFirst({
          where: { id, deleted, ...editable(actor) },
          select: fields,
        });
        if (!current) throw new NotFoundException("NOT_FOUND");
        if (subscriptionOperationId) {
          const previous = await tx.activityLog.findUnique({
            where: { id: subscriptionOperationId },
          });
          if (previous) {
            if (
              previous.userId !== actor.id ||
              previous.subjectId !== id ||
              previous.action !== action
            )
              throw new ConflictException("SUBSCRIPTION_OPERATION_CONFLICT");
            return current;
          }
        }
        data = { ...data, expiresAt: renewalExpiration(current.expiresAt, subscriptionMonths) };
      }
      const [user] = await tx.user.updateManyAndReturn({
        where: { id, deleted, ...editable(actor) },
        data,
        select: fields,
      });
      if (!user) throw new NotFoundException("NOT_FOUND");
      if (revoke)
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      await tx.activityLog.create({
        data: {
          ...(subscriptionOperationId ? { id: subscriptionOperationId } : {}),
          userId: actor.id,
          action,
          subjectId: id,
        },
      });
      return user;
    });
  }

  private checkNewRole(actor: Account, role?: "ADMIN" | "USER") {
    if (role === "ADMIN" && actor.role !== "ROOT") throw new ForbiddenException("FORBIDDEN");
  }

  private handleEmailConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      throw new ConflictException(
        error.meta?.modelName === "ActivityLog"
          ? "SUBSCRIPTION_OPERATION_CONFLICT"
          : "EMAIL_ALREADY_USED",
      );
    throw error;
  }
}
