import { z } from "zod";

export const emailSchema = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
export const passwordSchema = z.string().min(12).max(128);
export const deviceSchema = z.object({
  installationId: z.uuid(),
  name: z.string().trim().min(1).max(100),
  platform: z.string().trim().min(1).max(100),
  type: z.enum(["WEB", "MOBILE", "TV"]),
});
export type DeviceInput = z.infer<typeof deviceSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  device: deviceSchema,
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    planId: z.string().trim().min(1).max(100).optional(),
    email: emailSchema,
    password: passwordSchema,
    confirmation: passwordSchema,
    device: deviceSchema,
  })
  .strict();
export type RegisterInput = z.infer<typeof registerSchema>;

export const refreshSchema = z.object({ refreshToken: z.string().max(120) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  password: passwordSchema,
  confirmation: passwordSchema,
});
