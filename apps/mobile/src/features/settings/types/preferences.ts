export type Locale = "es" | "en" | "pt";
export interface Preferences {
  locale: Locale;
  metadataLocale: Locale;
  audio: Locale;
  subtitles: Locale | "off";
  quality: "auto" | "720" | "1080" | "2160";
  autoplay: boolean;
}
