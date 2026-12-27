import { Module } from "@nestjs/common";
import { ConfigModule } from "./config/config.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { UploadsModule } from "./modules/uploads/uploads.module.js";
import { UploadWorkerService } from "./modules/uploads/services/upload-worker.service.js";

@Module({
  imports: [ConfigModule, PrismaModule, UploadsModule],
  providers: [UploadWorkerService],
})
export class WorkerModule {}
