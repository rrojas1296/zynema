import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { MetadataController } from "./controllers/metadata.controller.js";
import { TmdbService } from "./services/tmdb.service.js";
import { EpisodeMetadataService } from "./services/episode-metadata.service.js";

@Module({
  imports: [AuthModule],
  controllers: [MetadataController],
  providers: [TmdbService, EpisodeMetadataService],
  exports: [TmdbService, EpisodeMetadataService],
})
export class MetadataModule {}
