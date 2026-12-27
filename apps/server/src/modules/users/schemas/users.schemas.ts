import { z } from "zod";
import { emailSchema, passwordSchema } from "../../auth/schemas/auth.schemas.js";

const settings = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  role: z.enum(["USER", "ADMIN"]),
  suspended: z.boolean(),
  activationPending: z.boolean(),
  mustChangePassword: z.boolean(),
  expiresAt: z.iso
    .datetime()
    .transform((value) => new Date(value))
    .nullable()
    .optional(),
  subscriptionMonths: z.number().int().min(1).max(120).optional(),
  maxProfiles: z.number().int().min(1).max(20),
  maxDevices: z.number().int().min(1).max(50),
});

const unambiguousSubscription = (input: { subscriptionMonths?: number; expiresAt?: Date | null }) =>
  input.subscriptionMonths === undefined || input.expiresAt === undefined;
const subscriptionError = {
  message: "Choose months or an expiration date, not both",
  path: ["subscriptionMonths"],
};

export const newUserSchema = settings
  .extend({
    activationPending: z.boolean().default(false),
    password: passwordSchema,
    confirmation: passwordSchema,
  })
  .refine(unambiguousSubscription, subscriptionError);
export const editUserSchema = settings
  .partial()
  .extend({
    subscriptionOperationId: z.uuid().optional(),
  })
  .refine(unambiguousSubscription, subscriptionError)
  .refine(
    (input) =>
      input.subscriptionOperationId === undefined || input.subscriptionMonths !== undefined,
    {
      path: ["subscriptionOperationId"],
      message: "An operation ID requires subscription months",
    },
  );
export const resetPasswordSchema = z.object({
  password: passwordSchema,
  confirmation: passwordSchema,
});
