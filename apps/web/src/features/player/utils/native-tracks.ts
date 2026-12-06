export interface NativeAudioTrack {
  enabled: boolean;
  language: string;
  label: string;
}
type NativeVideo = HTMLVideoElement & { audioTracks?: ArrayLike<NativeAudioTrack> };

export function audioTracks(video: HTMLVideoElement) {
  return Array.from((video as NativeVideo).audioTracks ?? []);
}

export function selectAudioTrack(video: HTMLVideoElement, index: number) {
  audioTracks(video).forEach((track, i) => {
    track.enabled = index === i;
  });
}

export function matchesLanguage(language: string, preference: string) {
  const first = language.toLowerCase().split("-")[0] ?? "";
  const alternatives: Record<string, readonly string[]> = {
    es: ["es", "spa"],
    en: ["en", "eng"],
    pt: ["pt", "por"],
  };
  return alternatives[preference]?.includes(first) ?? false;
}
