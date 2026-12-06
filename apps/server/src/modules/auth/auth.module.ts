import { Module } from "@nestjs/common";
import { AuthController } from "./controllers/auth.controller.js";
import { AuthGuard } from "./guards/auth.guard.js";
import { AuthService } from "./services/auth.service.js";
import { SessionTokensService } from "./services/session-tokens.service.js";
import { SessionService } from "./services/session.service.js";

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionTokensService, SessionService, AuthGuard],
  exports: [SessionTokensService, SessionService, AuthGuard],
})
export class AuthModule {}
