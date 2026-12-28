import { BlobSource, Input, MATROSKA, MP4, QTFF, WEBM } from "mediabunny";
import type { BrowserInspection } from "../types";

function validCodec(value: string | null): value is string {
  return Boolean(value && /^[a-z0-9._-]{1,100}$/i.test(value));
}

export async function readBrowserInspection(file: File): Promise<BrowserInspection | undefined> {
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  const formats = extension === "mp4" || extension === "m4v" ? [MP4]
    : extension === "mov" ? [QTFF, MP4]
    : extension === "webm" ? [WEBM]
    : extension === "mkv" ? [MATROSKA, WEBM] : [];
  if (!formats.length) return;
  const input = new Input({ formats, source: new BlobSource(file) });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) return;
    const [duration, width, height, videoCodec, codecString, audio, hdr] = await Promise.all([
      input.getDurationFromMetadata(undefined, { skipLiveWait: true }),
      video.getCodedWidth(),
      video.getCodedHeight(),
      video.getCodec(),
      video.getCodecParameterString(),
      input.getAudioTracks(),
      video.hasHighDynamicRange().catch(() => undefined),
    ]);
    if (!duration || duration < 0 || duration > 7 * 86_400 ||
      !Number.isInteger(width) || width < 1 || width > 16_384 ||
      !Number.isInteger(height) || height < 1 || height > 16_384 ||
      !validCodec(videoCodec) || !validCodec(codecString) || audio.length > 32) return;
    const tracks: BrowserInspection["tracks"] = [];
    for (const track of audio) {
      const [codec, audioCodecString, channels, language, title] = await Promise.all([
        track.getCodec(), track.getCodecParameterString(), track.getNumberOfChannels(),
        track.getLanguageCode(), track.getName(),
      ]);
      // The player needs complete codec identifiers to decide Direct Play. Fall back if unknown.
      if (!validCodec(codec) || !validCodec(audioCodecString) ||
        !Number.isInteger(channels) || channels < 1 || channels > 64 ||
        track.id < 0 || track.id > 65_535) return;
      tracks.push({
        index: track.id, type: "audio", codec, codecString: audioCodecString, channels,
        language: /^[a-z]{2,3}$/i.test(language) ? language : null,
        title: title?.slice(0, 120) ?? null,
      });
    }
    return { duration, width, height, codec: videoCodec === "avc" ? "h264" : videoCodec,
      codecString, hdr, tracks };
  } finally {
    input.dispose();
  }
}
