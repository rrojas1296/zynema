import type { Locale } from "@/features/settings/types/preferences";

const languageCodes: Record<Locale, readonly string[]> = {
  es: ["es", "spa"],
  en: ["en", "eng"],
  pt: ["pt", "por"],
};

export function languageMatches(language: string, locale: Locale) {
  return languageCodes[locale].includes(language.toLowerCase().split(/[-_]/)[0]);
}

type AudioTrack = { language: string; enabled: boolean };
type AudioTrackList = EventTarget & ArrayLike<AudioTrack>;

export function preferAudio(tracks: AudioTrackList | undefined, locale: Locale) {
  if (!tracks) return;
  const list = Array.from(tracks);
  const preferred = list.find((track) => languageMatches(track.language, locale));
  if (!preferred) return;
  preferred.enabled = true;
  for (const track of list) if (track !== preferred) track.enabled = false;
}

export function preferSubtitles(tracks: TextTrackList, locale: Locale | "off") {
  const list = Array.from(tracks).filter(
    (track) => track.kind === "subtitles" || track.kind === "captions",
  );
  const preferred =
    locale === "off" ? undefined : list.find((track) => languageMatches(track.language, locale));
  if (!preferred && locale !== "off") return;
  for (const track of list) track.mode = track === preferred ? "showing" : "disabled";
}

export function watchPreferredTracks(
  video: HTMLVideoElement,
  audio: Locale,
  subtitles: Locale | "off",
) {
  const audioTracks = (video as HTMLVideoElement & { audioTracks?: AudioTrackList }).audioTracks;
  const textTracks = video.textTracks;
  const apply = () => {
    preferAudio(audioTracks, audio);
    preferSubtitles(textTracks, subtitles);
  };
  apply();
  video.addEventListener("loadedmetadata", apply);
  audioTracks?.addEventListener("addtrack", apply);
  textTracks.addEventListener("addtrack", apply);
  return () => {
    video.removeEventListener("loadedmetadata", apply);
    audioTracks?.removeEventListener("addtrack", apply);
    textTracks.removeEventListener("addtrack", apply);
  };
}
