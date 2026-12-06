import { Prisma } from "../../../generated/prisma/client.js";

export const accountSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  mustChangePassword: true,
} satisfies Prisma.UserSelect;

export type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;
export type AuthenticatedRequest = import("express").Request & {
  principal: { account: Account; sessionId: string; deviceId: string };
};

export function activeAccount(now: Date): Prisma.UserWhereInput {
  return {
    deleted: false,
    suspended: false,
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
}

export function activeSession(now: Date): Prisma.SessionWhereInput {
  return {
    deleted: false,
    revokedAt: null,
    expiresAt: { gt: now },
    user: activeAccount(now),
    device: { deleted: false, revokedAt: null },
  };
}
