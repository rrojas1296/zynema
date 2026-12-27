import { z } from "zod";

export const accountSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: z.enum(["ROOT", "ADMIN", "USER"]),
  mustChangePassword: z.boolean(),
  activationPending: z.boolean().default(false),
});
export type Account = z.infer<typeof accountSchema>;

export const sessionSchema = z.object({
  account: accountSchema,
  accessToken: z.string().min(1).max(2048),
  refreshToken: z.string().min(1).max(120),
});
export type Session = z.infer<typeof sessionSchema>;
export interface DeviceInput {
  installationId: string;
  name: string;
  platform: string;
  type: "MOBILE";
}
export interface LoginInput {
  email: string;
  password: string;
}
export interface RegisterInput extends LoginInput {
  planId: string;
  name: string;
  confirmation: string;
}
export interface ChangePasswordInput {
  currentPassword: string;
  password: string;
  confirmation: string;
}
