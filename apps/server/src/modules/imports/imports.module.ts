import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { MetadataModule } from "../metadata/metadata.module.js";
import { FfprobeService } from "../processing/services/ffprobe.service.js";
import { StorageModule } from "../storage/storage.module.js";
import { ImportMediaService } from "./services/import-media.service.js";
import { ImportsController } from "./controllers/imports.controller.js";
import { ImportsService } from "./services/imports.service.js";

@Module({
  imports: [AuthModule, MetadataModule, StorageModule],
  providers: [FfprobeService, ImportMediaService, ImportsService],
  controllers: [ImportsController],
  exports: [ImportsService],
})
export class ImportsModule {}
