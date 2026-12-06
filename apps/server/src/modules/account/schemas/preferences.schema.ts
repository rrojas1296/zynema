import { z } from "zod";

const locale = z.enum(["es", "en", "pt"]);
export const preferenceSchema = z.object({
  locale,
  metadataLocale: locale,
  audio: locale,
  subtitles: z.enum(["es", "en", "pt", "off"]),
  quality: z.enum(["auto", "720", "1080", "2160"]),
  autoplay: z.boolean(),
});
