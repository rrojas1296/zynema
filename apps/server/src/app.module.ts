import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { ConfigModule } from "./config/config.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { ServerModule } from "./modules/server/server.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { SetupModule } from "./modules/setup/setup.module.js";
import { StorageModule } from "./modules/storage/storage.module.js";
import { ProfilesModule } from "./modules/profiles/profiles.module.js";
import { UsersModule } from "./modules/users/users.module.js";
import { AccountModule } from "./modules/account/account.module.js";
import { CatalogModule } from "./modules/catalog/catalog.module.js";
import { DashboardModule } from "./modules/dashboard/dashboard.module.js";
import { MetadataModule } from "./modules/metadata/metadata.module.js";
import { ImportsModule } from "./modules/imports/imports.module.js";
import { PlaybackModule } from "./modules/playback/playback.module.js";
import { HomeModule } from "./modules/home/home.module.js";
import { UploadsModule } from "./modules/uploads/uploads.module.js";
import { BillingModule } from "./modules/billing/billing.module.js";

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    ServerModule,
    AuthModule,
    BillingModule,
    SetupModule,
    StorageModule,
    ProfilesModule,
    UsersModule,
    AccountModule,
    CatalogModule,
    DashboardModule,
    MetadataModule,
    ImportsModule,
    PlaybackModule,
    HomeModule,
    UploadsModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 240 }]),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
