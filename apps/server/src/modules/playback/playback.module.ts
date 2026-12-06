import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { StorageModule } from "../storage/storage.module.js";
import { PlaybackFileService } from "./services/playback-file.service.js";
import { PlaybackController } from "./controllers/playback.controller.js";
import { PlaybackService } from "./services/playback.service.js";
import { StreamingController } from "./controllers/streaming.controller.js";

@Module({
  imports: [AuthModule, CatalogModule, StorageModule],
  providers: [PlaybackService, PlaybackFileService],
  controllers: [StreamingController, PlaybackController],
})
export class PlaybackModule {}
