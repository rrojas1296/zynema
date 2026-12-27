import { Module } from "@nestjs/common";
import { BillingSettingsService } from "./services/billing-settings.service.js";

@Module({ providers: [BillingSettingsService], exports: [BillingSettingsService] })
export class BillingConfigModule {}
