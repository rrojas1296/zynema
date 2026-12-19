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

const latinAmericanSpanish =
  /^(?:es|spa)-(?:419|ar|bo|cl|co|cr|cu|do|ec|gt|hn|mx|ni|pa|pe|pr|py|sv|us|uy|ve)(?:-|$)/i;
const spanish = /^(?:es|spa)(?:-|$)/i;

export function spanishTrackIndex(tracks: readonly { language: string }[]) {
  const latin = tracks.findIndex(({ language }) => latinAmericanSpanish.test(language));
  return latin >= 0 ? latin : tracks.findIndex(({ language }) => spanish.test(language));
}
