import { AdminDevicesController } from "./controllers/admin-devices.controller.js";
import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { AccountController } from "./controllers/account.controller.js";
import { AccountService } from "./services/account.service.js";

@Module({
  imports: [AuthModule],
  controllers: [AccountController, AdminDevicesController],
  providers: [AccountService],
  exports: [AccountService],
})
export class AccountModule {}
