import { ForbiddenException, Injectable } from "@nestjs/common";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import {
  billingSettingsSchema,
  billingSettingsReadSchema,
  defaultBillingSettings,
  type BillingSettingsInput,
} from "../schemas/billing.schemas.js";

@Injectable()
export class BillingSettingsService {
  constructor(private readonly db: PrismaService) {}

  async get(tx: Prisma.TransactionClient = this.db) {
    const row = await tx.billingSettings.findUnique({ where: { id: "manual" } });
    if (!row) return defaultBillingSettings;
    const { enabled, registrationEnabled, androidEnabled, destinations, methods, plans } = row;
    const settings = billingSettingsReadSchema.parse({
      enabled,
      registrationEnabled,
      androidEnabled,
      instructions: "",
      destinations,
      methods,
      plans,
    });
    // Legacy configurations need explicit recipient details before accepting new payments.
    return billingSettingsSchema.safeParse(settings).success
      ? settings
      : {
          ...settings,
          enabled: false,
          registrationEnabled: false,
          androidEnabled: false,
        };
  }

  async publicSettings() {
    const settings = await this.get();
    return { ...settings, plans: settings.plans.filter((plan) => plan.enabled) };
  }

  async update(actorId: string, input: BillingSettingsInput) {
    const settings = { ...input, instructions: "" };
    return this.db.$transaction(async (tx) => {
      await tx.billingSettings.upsert({
        where: { id: "manual" },
        create: { id: "manual", ...settings },
        update: settings,
      });
      await tx.activityLog.create({
        data: { userId: actorId, action: "BILLING_SETTINGS_UPDATED" },
      });
      return settings;
    });
  }

  async requireRegistration(tx: Prisma.TransactionClient = this.db) {
    // Lock the configuration against concurrent disabling while creating the account.
    await tx.$queryRaw`SELECT "id" FROM "BillingSettings" WHERE "id" = 'manual' FOR SHARE`;
    const settings = await this.get(tx);
    if (!settings.enabled || !settings.registrationEnabled)
      throw new ForbiddenException("REGISTRATION_DISABLED");
    return settings;
  }
}
