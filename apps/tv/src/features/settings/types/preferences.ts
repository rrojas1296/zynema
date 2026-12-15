export const localeOptions = ["es", "en", "pt"] as const;
export type Locale = (typeof localeOptions)[number];
export interface Preferences {
  autoplay: boolean;
  audio: Locale;
  subtitles: Locale | "off";
}

export interface AccountPreferences extends Preferences {
  locale: Locale;
  metadataLocale: Locale;
  quality: "auto" | "720" | "1080" | "2160";
}
