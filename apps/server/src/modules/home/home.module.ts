import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { HomeController } from "./controllers/home.controller.js";
import { HomeService } from "./services/home.service.js";

@Module({
  imports: [AuthModule, CatalogModule],
  providers: [HomeService],
  controllers: [HomeController],
})
export class HomeModule {}
