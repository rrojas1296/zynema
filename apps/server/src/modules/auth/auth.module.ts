import { Module } from "@nestjs/common";
import { BillingConfigModule } from "../../modules/billing/billing-config.module.js";
import { AuthController } from "./controllers/auth.controller.js";
import { AuthGuard } from "./guards/auth.guard.js";
import { AuthService } from "./services/auth.service.js";
import { SessionTokensService } from "./services/session-tokens.service.js";
import { SessionService } from "./services/session.service.js";

@Module({
  imports: [BillingConfigModule],
  controllers: [AuthController],
  providers: [AuthService, SessionTokensService, SessionService, AuthGuard],
  exports: [SessionTokensService, SessionService, AuthGuard],
})
export class AuthModule {}
