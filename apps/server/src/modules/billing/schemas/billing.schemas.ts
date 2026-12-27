import { z } from "zod";

export const billingMethodSchema = z.enum(["YAPE", "PLIN", "TRANSFER"]);
export const billingStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
const planSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(100),
    months: z.number().int().min(1).max(120),
    amountCents: z.number().int().min(1).max(2_147_483_647),
    currency: z.literal("PEN"),
    enabled: z.boolean(),
  })
  .strict();
export const billingDestinationSchema = z.discriminatedUnion("method", [
  z
    .object({
      method: z.literal("YAPE"),
      holder: z.string().trim().min(1).max(100),
      phone: z.string().regex(/^9\d{8}$/),
    })
    .strict(),
  z
    .object({
      method: z.literal("PLIN"),
      holder: z.string().trim().min(1).max(100),
      phone: z.string().regex(/^9\d{8}$/),
    })
    .strict(),
  z
    .object({
      method: z.literal("TRANSFER"),
      holder: z.string().trim().min(1).max(100),
      bank: z.string().trim().min(1).max(100),
      account: z.string().regex(/^\d{6,24}$/),
    })
    .strict(),
]);
export const billingSettingsReadSchema = z
  .object({
    enabled: z.boolean(),
    registrationEnabled: z.boolean(),
    androidEnabled: z.boolean(),
    // Deprecated compatibility field: no longer used as a payment destination.
    instructions: z.string().trim().max(10_000).default(""),
    destinations: z.array(billingDestinationSchema).max(3).default([]),
    methods: z.array(billingMethodSchema).max(3),
    plans: z.array(planSchema).max(100),
  })
  .strict();
export const billingSettingsSchema = billingSettingsReadSchema.superRefine((settings, ctx) => {
  const destinationMethods = settings.destinations.map((destination) => destination.method);
  if (
    new Set(destinationMethods).size !== destinationMethods.length ||
    settings.methods.length !== destinationMethods.length ||
    settings.methods.some((method) => !destinationMethods.includes(method))
  )
    ctx.addIssue({
      code: "custom",
      path: ["destinations"],
      message: "Each enabled method requires exactly one destination",
    });
  if (new Set(settings.plans.map((plan) => plan.id)).size !== settings.plans.length)
    ctx.addIssue({ code: "custom", path: ["plans"], message: "Plan IDs must be unique" });
  if (new Set(settings.methods).size !== settings.methods.length)
    ctx.addIssue({ code: "custom", path: ["methods"], message: "Methods must be unique" });
  if (
    settings.enabled &&
    (!settings.methods.length || !settings.plans.some((plan) => plan.enabled))
  )
    ctx.addIssue({
      code: "custom",
      message: "Enabled billing requires payment destinations and an enabled plan",
    });
  if (!settings.enabled && (settings.registrationEnabled || settings.androidEnabled))
    ctx.addIssue({ code: "custom", message: "Registration and Android require enabled billing" });
});
export type BillingSettingsInput = z.infer<typeof billingSettingsSchema>;
export const defaultBillingSettings: BillingSettingsInput = {
  enabled: false,
  registrationEnabled: false,
  androidEnabled: false,
  instructions: "",
  destinations: [],
  methods: [],
  plans: [],
};
export const billingPayloadSchema = z
  .object({
    operationId: z.uuid(),
    planId: z.string().trim().min(1).max(100),
    method: billingMethodSchema,
    reference: z.string().trim().min(1).max(200),
    // Deprecated: keep old clients/retries compatible; new requests use server receipt time.
    paidAt: z.iso
      .datetime({ offset: true })
      .transform((value) => new Date(value).toISOString())
      .optional(),
    notes: z.string().trim().max(2000).optional(),
    channel: z.enum(["WEB", "ANDROID"]),
  })
  .strict();
export type BillingPayload = z.infer<typeof billingPayloadSchema>;
export const rejectBillingSchema = z
  .object({ reason: z.string().trim().min(1).max(2000) })
  .strict();
