import { DocumentedBody } from "../../../common/decorators/openapi.js";
import { Body, Controller, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { parse } from "../../../common/utils/validation.js";
import { sessionExpiryMs } from "../../auth/services/session-tokens.service.js";
import { requireSameOrigin, setWebSession } from "../../auth/utils/web-session-cookie.js";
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

  @DocumentedBody(setupSchema)
  @Post("web/complete")
  async completeWeb(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    requireSameOrigin(req, res);
    const expires = new Date(Date.now() + sessionExpiryMs);
    return setWebSession(res, await this.setup.complete(parse(setupSchema, body)), expires);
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
