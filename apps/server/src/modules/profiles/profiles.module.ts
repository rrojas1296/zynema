import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { ProfilesController } from "./controllers/profiles.controller.js";
import { ProfilesService } from "./services/profiles.service.js";
import { ProfileAvatarService } from "./services/profile-avatar.service.js";

@Module({
  imports: [AuthModule],
  controllers: [ProfilesController],
  providers: [ProfilesService, ProfileAvatarService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
