import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import { browseSchema, directorySchema, storageInputSchema } from "../schemas/storage.schemas.js";
import { StorageService } from "../services/storage.service.js";

@ApiTags("storage")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Roles("ROOT", "ADMIN")
@Controller("storage")
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @DocumentedQuery(paginationSchema)
  @Get()
  list(@Query() query: unknown) {
    return this.storage.list(parse(paginationSchema, query));
  }

  @DocumentedBody(storageInputSchema)
  @Post()
  create(@Body() body: unknown) {
    return this.storage.create(parse(storageInputSchema, body));
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.storage.get(parse(z.uuid(), id));
  }

  @DocumentedBody(storageInputSchema.partial().extend({ enabled: z.boolean().optional() }))
  @Patch(":id")
  edit(@Param("id") id: string, @Body() body: unknown) {
    const { name, enabled, credentials } = parse(
      storageInputSchema.partial().extend({ enabled: z.boolean().optional() }),
      body,
    );
    return this.storage.edit(parse(z.uuid(), id), { name, enabled, credentials });
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("id") id: string) {
    return this.storage.remove(parse(z.uuid(), id));
  }

  @DocumentedQuery(browseSchema)
  @Get(":id/entries")
  browse(@Param("id") id: string, @Query() query: unknown) {
    const { path, q, cursor } = parse(browseSchema, query);
    return this.storage.operateSaved(parse(z.uuid(), id), (provider) =>
      provider.browse(path, q, cursor),
    );
  }

  @DocumentedBody(directorySchema)
  @Post(":id/directories")
  mkdir(@Param("id") id: string, @Body() body: unknown) {
    const { path, name } = parse(directorySchema, body);
    return this.storage.operateSaved(parse(z.uuid(), id), (provider) =>
      provider.createDirectory(path ? `${path}/${name}` : name),
    );
  }

  @DocumentedBody(browseSchema)
  @Post(":id/scan")
  scan(@Param("id") id: string, @Body() body: unknown) {
    const { path } = parse(browseSchema, body);
    return this.storage.scan(parse(z.uuid(), id), path);
  }
}
