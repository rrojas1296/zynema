import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { StorageController } from "./controllers/storage.controller.js";
import { StorageCredentialsService } from "./services/storage-credentials.service.js";
import { StorageService } from "./services/storage.service.js";

@Module({
  imports: [AuthModule],
  providers: [StorageService, StorageCredentialsService],
  controllers: [StorageController],
  exports: [StorageService],
})
export class StorageModule {}
