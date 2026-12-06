import { DocumentedBody } from "../../../common/decorators/openapi.js";
import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { ApiHeader, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { parse } from "../../../common/utils/validation.js";
import { StorageService } from "../../storage/services/storage.service.js";
import { InstallationGuard } from "../guards/installation.guard.js";
import {
  setupBrowseSchema,
  setupDirectorySchema,
  setupSchema,
  setupTestSchema,
} from "../schemas/setup.schemas.js";
import { SetupService } from "../services/setup.service.js";

@ApiTags("setup")
@ApiHeader({ name: "X-Installation-Token", required: true })
@Throttle({ default: { ttl: 60_000, limit: 16 } })
@UseGuards(InstallationGuard)
@Controller("setup")
export class SetupController {
  constructor(
    private readonly setup: SetupService,
    private readonly storage: StorageService,
  ) {}

  @DocumentedBody(setupSchema)
  @Post("complete")
  complete(@Body() body: unknown) {
    return this.setup.complete(parse(setupSchema, body));
  }

  @DocumentedBody(setupTestSchema)
  @Post("storage/test")
  async testConnection(@Body() body: unknown) {
    const { credentials } = parse(setupTestSchema, body);
    await this.storage.operate(credentials, (provider) => provider.testConnection());
    return { available: true };
  }

  @DocumentedBody(setupBrowseSchema)
  @Post("storage/directories/list")
  browse(@Body() body: unknown) {
    const { credentials, path, q, cursor } = parse(setupBrowseSchema, body);
    return this.storage.operate(credentials, (provider) => provider.browse(path, q, cursor));
  }

  @DocumentedBody(setupDirectorySchema)
  @Post("storage/directories/create")
  mkdir(@Body() body: unknown) {
    const { credentials, path, name } = parse(setupDirectorySchema, body);
    return this.storage.operate(credentials, (provider) =>
      provider.createDirectory(path ? `${path}/${name}` : name),
    );
  }
}
