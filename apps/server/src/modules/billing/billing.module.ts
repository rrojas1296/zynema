import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { BillingController } from "./controllers/billing.controller.js";
import { BillingService } from "./services/billing.service.js";
import { PaymentReceiptStorageService } from "./services/payment-receipt-storage.service.js";
import { BillingConfigModule } from "./billing-config.module.js";

@Module({
  imports: [AuthModule, BillingConfigModule],
  controllers: [BillingController],
  providers: [BillingService, PaymentReceiptStorageService],
})
export class BillingModule {}
