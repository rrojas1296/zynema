import { execFile } from "node:child_process";
import { extname } from "node:path";
import { promisify } from "node:util";
import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { z } from "zod";

import { codecString } from "../utils/codec-string.js";
const execute = promisify(execFile);
const formats = {
  ".mp4": { format: "mov", mime: "video/mp4" },
  ".m4v": { format: "mov", mime: "video/mp4" },
  ".mov": { format: "mov", mime: "video/quicktime" },
  ".mkv": { format: "matroska", mime: "video/x-matroska" },
  ".webm": { format: "matroska", mime: "video/webm" },
} as const;
const probe = z.object({
  format: z.object({
    duration: z.string().optional(),
    bit_rate: z.string().optional(),
    format_name: z.string().optional(),
  }),
  streams: z
    .array(
      z.object({
        index: z.number().int(),
        codec_name: z.string().optional(),
        codec_tag_string: z.string().optional(),
        extradata: z.string().optional(),
        profile: z.string().optional(),
        codec_type: z.string(),
        width: z.number().optional(),
        height: z.number().optional(),
        avg_frame_rate: z.string().optional(),
        color_transfer: z.string().optional(),
        channels: z.number().optional(),
        tags: z
          .object({ language: z.string().optional(), title: z.string().optional() })
          .optional(),
      }),
    )
    .max(200),
});

export function videoFormat(key: string) {
  const extension = extname(key).toLowerCase();
  if (!Object.hasOwn(formats, extension))
    throw new UnprocessableEntityException("UNSUPPORTED_FILE");
  return { extension, ...formats[extension as keyof typeof formats] };
}

@Injectable()
export class FfprobeService {
  async inspect(source: string, key: string, remote: boolean) {
    const { extension, format, mime } = videoFormat(key);
    try {
      const { stdout } = await execute(
        "ffprobe",
        [
          "-v",
          "error",
          "-protocol_whitelist",
          remote ? "https,tls,tcp" : "file",
          "-f",
          format,
          ...(format === "mov" ? ["-enable_drefs", "0", "-use_absolute_path", "0"] : []),
          "-show_format",
          "-show_streams",
          "-show_data",
          "-of",
          "json",
          "-i",
          source,
        ],
        { timeout: 20_000, killSignal: "SIGKILL", maxBuffer: 512 * 1024 },
      );
      const { format: container, streams } = probe.parse(JSON.parse(stdout));
      const video = streams.find((stream) => stream.codec_type === "video" && stream.height);
      const duration = Number(container.duration);
      if (!video || !Number.isFinite(duration) || duration <= 0) throw new Error("Invalid video");
      return {
        extension,
        mimeType: mime,
        inspection: {
          duration,
          width: video.width ?? null,
          height: video.height ?? null,
          codec: video.codec_name ?? null,
          codecString: codecString(
            video.codec_name,
            video.extradata,
            video.profile,
            video.codec_tag_string,
          ),
          frameRate: video.avg_frame_rate ?? null,
          bitrate: Number(container.bit_rate) || null,
          container: container.format_name ?? null,
          hdr: ["smpte2084", "arib-std-b67"].includes(video.color_transfer ?? ""),
          tracks: streams
            .filter(({ codec_type }) => codec_type === "audio" || codec_type === "subtitle")
            .map((track) => ({
              index: track.index,
              type: track.codec_type,
              codec: track.codec_name ?? null,
              codecString: codecString(
                track.codec_name,
                track.extradata,
                track.profile,
                track.codec_tag_string,
              ),
              language: track.tags?.language ?? null,
              title: track.tags?.title ?? null,
              channels: track.channels ?? null,
            })),
        },
      };
    } catch {
      throw new UnprocessableEntityException("INSPECTION_FAILED");
    }
  }
}
