import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { ProfilesModule } from "../profiles/profiles.module.js";
import { UsersController } from "./controllers/users.controller.js";
import { UsersService } from "./services/users.service.js";

@Module({
  imports: [AuthModule, ProfilesModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
