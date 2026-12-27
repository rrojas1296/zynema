import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { ImportsModule } from "../imports/imports.module.js";
import { StorageModule } from "../storage/storage.module.js";
import { UploadsController } from "./controllers/uploads.controller.js";
import { UploadsService } from "./services/uploads.service.js";
import { UploadLockService } from "./services/upload-lock.service.js";

@Module({
  imports: [AuthModule, ImportsModule, StorageModule],
  controllers: [UploadsController],
  providers: [UploadsService, UploadLockService],
  exports: [UploadsService],
})
export class UploadsModule {}
