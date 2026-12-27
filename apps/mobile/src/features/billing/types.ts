import { z } from "zod";

export const settingsSchema = z.object({
  enabled: z.boolean(),
  registrationEnabled: z.boolean(),
  androidEnabled: z.boolean(),
  instructions: z.string().default(""),
  destinations: z
    .array(
      z.discriminatedUnion("method", [
        z.object({ method: z.enum(["YAPE", "PLIN"]), holder: z.string(), phone: z.string() }),
        z.object({
          method: z.literal("TRANSFER"),
          holder: z.string(),
          bank: z.string(),
          account: z.string(),
        }),
      ]),
    )
    .default([]),
  methods: z.array(z.enum(["YAPE", "PLIN", "TRANSFER"])),
  plans: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      months: z.number().int().positive(),
      amountCents: z.number().int().positive(),
      currency: z.literal("PEN"),
      enabled: z.boolean(),
    }),
  ),
});
export type BillingSettings = z.infer<typeof settingsSchema>;
export const subscriptionSchema = z.object({
  status: z.enum(["pending", "expired", "active", "unlimited"]),
  expiresAt: z.string().nullable(),
  daysRemaining: z.number().nullable(),
  serverNow: z.string(),
});
export type Subscription = z.infer<typeof subscriptionSchema>;
export const billingRequestSchema = z.object({
  id: z.string(),
  userId: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]),
  planName: z.string(),
  months: z.number(),
  amountCents: z.number(),
  currency: z.literal("PEN"),
  method: z.enum(["YAPE", "PLIN", "TRANSFER"]),
  reference: z.string(),
  paidAt: z.string(),
  notes: z.string().nullable().optional(),
  hasEvidence: z.boolean(),
  createdAt: z.string(),
  reviewedAt: z.string().nullable(),
  reviewReason: z.string().nullable(),
  previousExpiresAt: z.string().nullable(),
  newExpiresAt: z.string().nullable(),
});
export type BillingRequest = z.infer<typeof billingRequestSchema>;
export type PaymentMethod = BillingSettings["methods"][number];
export interface Evidence {
  uri: string;
  mimeType: string;
  fileSize: number;
}
export interface PaymentDraft {
  version: 1;
  operationId: string;
  planId: string;
  method: PaymentMethod | "";
  reference: string;
  paidAt: string;
  notes: string;
  evidence: Evidence | null;
}
