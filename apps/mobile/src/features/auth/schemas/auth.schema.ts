import { z } from "zod";

// Login permits existing passwords shorter than the new-password policy, matching the server.
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email().max(254))
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    password: z.string().min(12).max(128),
    confirmation: z.string().min(12).max(128),
  })
  .refine((input) => input.password === input.confirmation, {
    path: ["confirmation"],
    message: "PASSWORD_MISMATCH",
  });
