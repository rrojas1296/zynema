import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AllowExpiredSubscription, AuthGuard, Roles } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import {
  billingPayloadSchema,
  billingSettingsSchema,
  billingStatusSchema,
  rejectBillingSchema,
} from "../schemas/billing.schemas.js";
import { BillingSettingsService } from "../services/billing-settings.service.js";
import { BillingService } from "../services/billing.service.js";
import { maxEvidenceBytes, type EvidenceUpload } from "../utils/evidence.js";

@ApiTags("billing")
@Controller("billing")
export class BillingController {
  constructor(
    private readonly settings: BillingSettingsService,
    private readonly billing: BillingService,
  ) {}

  @Get("settings")
  publicSettings() {
    return this.settings.publicSettings();
  }

  @Get("admin/settings")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT", "ADMIN")
  adminSettings() {
    return this.settings.get();
  }

  @Put("admin/settings")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT", "ADMIN")
  updateSettings(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.settings.update(principal.account.id, parse(billingSettingsSchema, body));
  }

  @Get("requests")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @AllowExpiredSubscription()
  listOwn(@Req() { principal }: AuthenticatedRequest) {
    return this.billing.listOwn(principal.account.id);
  }

  @Post("requests")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @AllowExpiredSubscription()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @UseInterceptors(
    FileInterceptor("evidence", {
      limits: { fileSize: maxEvidenceBytes, files: 1, fields: 1, parts: 2, fieldSize: 16_384 },
    }),
  )
  submit(
    @Req() { principal }: AuthenticatedRequest,
    @Body() body: unknown,
    @UploadedFile() file?: EvidenceUpload,
  ) {
    const { payload } = parse(z.object({ payload: z.string().max(16_384) }).strict(), body);
    let decoded: unknown;
    try {
      decoded = JSON.parse(payload);
    } catch {
      throw new BadRequestException("INVALID_PAYLOAD");
    }
    return this.billing.submit(principal.account, parse(billingPayloadSchema, decoded), file);
  }

  @Post("requests/:id/cancel")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @AllowExpiredSubscription()
  cancel(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.billing.cancel(principal.account, parse(z.uuid(), id));
  }

  @Get("requests/:id/evidence")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @AllowExpiredSubscription()
  @Header("Cache-Control", "private, no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async evidence(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    const evidence = await this.billing.evidence(principal.account, parse(z.uuid(), id));
    // StreamableFile bypasses ApiResponseInterceptor's JSON envelope.
    return new StreamableFile(evidence.bytes, {
      type: evidence.mime,
      disposition: "inline",
      length: evidence.bytes.length,
    });
  }

  @Post("admin/evidence/cleanup")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT", "ADMIN")
  cleanupEvidence(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    const { dryRun } = parse(z.object({ dryRun: z.boolean().default(true) }).strict(), body);
    return this.billing.cleanupEvidence(principal.account, dryRun);
  }

  @Post("admin/evidence/orphans/cleanup")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT")
  cleanupOrphanEvidence(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    const { dryRun, cursor } = parse(
      z
        .object({
          dryRun: z.boolean().default(true),
          cursor: z.string().min(1).max(2048).optional(),
        })
        .strict(),
      body,
    );
    return this.billing.cleanupOrphanEvidence(principal.account, dryRun, cursor);
  }

  @Get("admin/requests")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT", "ADMIN")
  listAdmin(@Req() { principal }: AuthenticatedRequest, @Query("status") status?: string) {
    return this.billing.listAdmin(principal.account, parse(billingStatusSchema.optional(), status));
  }

  @Post("admin/requests/:id/approve")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT", "ADMIN")
  approve(@Req() { principal }: AuthenticatedRequest, @Param("id") id: string) {
    return this.billing.review(principal.account, parse(z.uuid(), id), "APPROVED");
  }

  @Post("admin/requests/:id/reject")
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Roles("ROOT", "ADMIN")
  reject(
    @Req() { principal }: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.billing.review(
      principal.account,
      parse(z.uuid(), id),
      "REJECTED",
      parse(rejectBillingSchema, body).reason,
    );
  }
}
