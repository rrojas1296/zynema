import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { DashboardController } from "./controllers/dashboard.controller.js";
import { OperationsController } from "./controllers/operations.controller.js";
import { UsersModule } from "../users/users.module.js";

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [DashboardController, OperationsController],
})
export class DashboardModule {}
