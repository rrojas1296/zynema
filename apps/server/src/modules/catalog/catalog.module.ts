import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CatalogService } from "./services/catalog.service.js";
import { CatalogController } from "./controllers/catalog.controller.js";
import { AdminMediaController } from "./controllers/admin-media.controller.js";
import { AdminGenresController } from "./controllers/admin-genres.controller.js";
import { MetadataModule } from "../metadata/metadata.module.js";

@Module({
  imports: [AuthModule, MetadataModule],
  providers: [CatalogService],
  controllers: [CatalogController, AdminMediaController, AdminGenresController],
  exports: [CatalogService],
})
export class CatalogModule {}
