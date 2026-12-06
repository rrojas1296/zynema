import { DocumentedQuery, DocumentedBody } from "../../../common/decorators/openapi.js";
import { Body, Controller, Get, HttpCode, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { AuthGuard } from "../../auth/guards/auth.guard.js";
import type { AuthenticatedRequest } from "../../auth/utils/session-account.js";
import {
  authorizePlayback,
  playbackId,
  playbackTarget,
  saveProgress,
} from "../schemas/playback.schemas.js";
import { PlaybackService } from "../services/playback.service.js";

@ApiTags("playback")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("playback")
export class PlaybackController {
  constructor(private readonly playback: PlaybackService) {}

  @DocumentedQuery(playbackTarget)
  @Get("versions")
  versions(@Req() { principal }: AuthenticatedRequest, @Query() query: unknown) {
    return this.playback.versions(principal.account.id, parse(playbackTarget, query));
  }

  @DocumentedBody(authorizePlayback)
  @Post()
  authorize(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.playback.authorize(principal, parse(authorizePlayback, body));
  }

  @DocumentedBody(playbackId.extend({ renew: z.boolean().default(false) }))
  @Post("heartbeat")
  @HttpCode(200)
  heartbeat(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    const { sessionId, renew } = parse(
      playbackId.extend({ renew: z.boolean().default(false) }),
      body,
    );
    return this.playback.heartbeat(principal.sessionId, sessionId, renew);
  }

  @DocumentedBody(saveProgress)
  @Post("progress")
  @HttpCode(204)
  progress(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.playback.progress(principal.sessionId, parse(saveProgress, body));
  }

  @DocumentedBody(playbackTarget.extend({ completed: z.boolean() }))
  @Put("watched")
  mark(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    const { completed, ...target } = parse(playbackTarget.extend({ completed: z.boolean() }), body);
    return this.playback.mark(principal.account.id, target, completed);
  }

  @DocumentedBody(playbackId)
  @Post("end")
  @HttpCode(204)
  end(@Req() { principal }: AuthenticatedRequest, @Body() body: unknown) {
    return this.playback.end(principal.sessionId, parse(playbackId, body).sessionId);
  }
}
