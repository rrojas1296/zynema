import { z } from "zod";
import { emailSchema, passwordSchema } from "../../auth/schemas/auth.schemas.js";

const settings = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  role: z.enum(["USER", "ADMIN"]),
  suspended: z.boolean(),
  mustChangePassword: z.boolean(),
  expiresAt: z.iso
    .datetime()
    .transform((value) => new Date(value))
    .nullable()
    .optional(),
  maxProfiles: z.number().int().min(1).max(20),
  maxDevices: z.number().int().min(1).max(50),
  maxStreams: z.number().int().min(1).max(20),
});

export const newUserSchema = settings.extend({
  password: passwordSchema,
  confirmation: passwordSchema,
});
export const editUserSchema = settings.partial();
export const resetPasswordSchema = z.object({
  password: passwordSchema,
  confirmation: passwordSchema,
});
