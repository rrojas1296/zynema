import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { Controller, Get, Head, NotFoundException, Query, Req, Res } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { z } from "zod";
import { parse } from "../../../common/utils/validation.js";
import { PlaybackFileService } from "../services/playback-file.service.js";
import { PlaybackService } from "../services/playback.service.js";
import { parseRange } from "../utils/byte-range.js";

@ApiExcludeController()
@Controller("streaming")
export class StreamingController {
  constructor(
    private readonly playback: PlaybackService,
    private readonly files: PlaybackFileService,
  ) {}

  @Head("local")
  head(@Query("ticket") ticket: unknown, @Req() request: Request, @Res() response: Response) {
    return this.stream(ticket, request, response, true);
  }

  @Get("local")
  get(@Query("ticket") ticket: unknown, @Req() request: Request, @Res() response: Response) {
    return this.stream(ticket, request, response, request.method === "HEAD");
  }

  private async stream(ticket: unknown, request: Request, response: Response, head: boolean) {
    const claims = await this.files.verify(parse(z.string().max(1024), ticket));
    const { file } = await this.playback.current(claims.sub, undefined, claims.file);
    const path = await this.files.localPath(file);
    const handle = await open(
      path,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    ).catch(() => null);
    if (!handle) throw new NotFoundException("NOT_FOUND");
    try {
      const { size } = await handle.stat({ bigint: true });
      if (
        size !== file.size ||
        size <= 0n ||
        size > BigInt(Number.MAX_SAFE_INTEGER) ||
        !(await handle.stat()).isFile()
      ) {
        throw new NotFoundException("NOT_FOUND");
      }
      const length = Number(size);
      response.set({
        "Accept-Ranges": "bytes",
        "Content-Type": file.mimeType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      });
      const range = request.headers.range ? parseRange(request.headers.range, length) : null;
      if (request.headers.range && !range) {
        response
          .status(416)
          .set({ "Content-Range": `bytes */${length}`, "Content-Length": "0" })
          .end();
        return;
      }
      if (range)
        response.status(206).set({
          "Content-Length": String(range.end - range.start + 1),
          "Content-Range": `bytes ${range.start}-${range.end}/${length}`,
        });
      else response.status(200).set("Content-Length", String(length));
      if (head) response.end();
      else
        await pipeline(handle.createReadStream({ ...range, autoClose: false }), response).catch(
          (error: unknown) => {
            if (!response.destroyed) throw error;
          },
        );
    } finally {
      await handle.close();
    }
  }
}
