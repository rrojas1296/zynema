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

type VideoInspectionReason =
  | "PROBE_TIMEOUT"
  | "PROBE_OUTPUT_LIMIT"
  | "PROBE_BINARY_MISSING"
  | "PROBE_SPAWN_FAILED"
  | `PROBE_HTTP_${number}`
  | "PROBE_PROTOCOL_BLOCKED"
  | "PROBE_TLS_FAILED"
  | "PROBE_NETWORK_FAILED"
  | "PROBE_READ_FAILED"
  | "PROBE_INVALID_MEDIA"
  | "PROBE_INVALID_OPTION"
  | "PROBE_EXEC_FAILED"
  | "INVALID_PROBE_OUTPUT";

export class VideoInspectionException extends UnprocessableEntityException {
  constructor(readonly reason: VideoInspectionReason) {
    super("INSPECTION_FAILED");
  }

  static fromExecutionError(error: unknown, remote: boolean) {
    if (error instanceof Error) {
      const code = "code" in error ? error.code : undefined;
      if (code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER")
        return new VideoInspectionException("PROBE_OUTPUT_LIMIT");
      if ("killed" in error && error.killed === true)
        return new VideoInspectionException("PROBE_TIMEOUT");
      if (code === "ENOENT") return new VideoInspectionException("PROBE_BINARY_MISSING");
      if (typeof code === "string") return new VideoInspectionException("PROBE_SPAWN_FAILED");

      // Parse fixed diagnostic markers; never retain the subprocess error, its command or stderr.
      const stderr = "stderr" in error && typeof error.stderr === "string" ? error.stderr : "";
      if (remote) {
        const status = /\b(?:HTTP error|Server returned)\s+([45]\d{2})\b/i.exec(stderr)?.[1];
        if (status) return new VideoInspectionException(`PROBE_HTTP_${Number(status)}`);
        if (/not on whitelist|protocol not found/i.test(stderr))
          return new VideoInspectionException("PROBE_PROTOCOL_BLOCKED");
        if (/\b(?:TLS|SSL) (?:connection|handshake|error)|certificate (?:verify|verification)|error in the (?:pull|push) function/i.test(stderr))
          return new VideoInspectionException("PROBE_TLS_FAILED");
        if (/connection (?:timed out|reset|refused)|network is unreachable|failed to resolve hostname|temporary failure in name resolution/i.test(stderr))
          return new VideoInspectionException("PROBE_NETWORK_FAILED");
      }
      if (/stream ends prematurely|input\/output error|partial file/i.test(stderr))
        return new VideoInspectionException("PROBE_READ_FAILED");
      if (/moov atom not found|invalid data found when processing input/i.test(stderr))
        return new VideoInspectionException("PROBE_INVALID_MEDIA");
      if (/unrecognized option|option .* not found/i.test(stderr))
        return new VideoInspectionException("PROBE_INVALID_OPTION");
    }
    return new VideoInspectionException("PROBE_EXEC_FAILED");
  }
}

@Injectable()
export class FfprobeService {
  async inspect(source: string, key: string, remote: boolean) {
    const { extension, format, mime } = videoFormat(key);
    let stdout: string;
    try {
      const result = await execute(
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
      stdout = result.stdout;
    } catch (error) {
      throw VideoInspectionException.fromExecutionError(error, remote);
    }
    try {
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
      throw new VideoInspectionException("INVALID_PROBE_OUTPUT");
    }
  }
}
