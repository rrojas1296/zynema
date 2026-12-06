import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { StorageModule } from "../storage/storage.module.js";
import { InstallationGuard } from "./guards/installation.guard.js";
import { SetupController } from "./controllers/setup.controller.js";
import { SetupService } from "./services/setup.service.js";

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [SetupController],
  providers: [InstallationGuard, SetupService],
})
export class SetupModule {}
