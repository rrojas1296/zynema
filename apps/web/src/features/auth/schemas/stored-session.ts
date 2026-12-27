import { z } from "zod";

export const storedProfileSchema = z.object({
  profileId: z.uuid().nullable(),
  profileAccountId: z.uuid(),
  serverUrl: z.url(),
  serverIdentity: z.uuid().nullable(),
});

export const storedSessionSchema = z.object({
  session: z.object({
    account: z.object({
      id: z.uuid(),
      name: z.string().min(1).max(100),
      email: z.email().max(254),
      role: z.enum(["ROOT", "ADMIN", "USER"]),
      mustChangePassword: z.boolean(),
      activationPending: z.boolean().optional(),
    }),
    accessToken: z.string().min(1).max(16384),
    refreshToken: z.string().min(1).max(16384),
  }),
  profileId: z.uuid().nullable(),
  serverUrl: z.url(),
  serverIdentity: z.uuid().nullable(),
});
