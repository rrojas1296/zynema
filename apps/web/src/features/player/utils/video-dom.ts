export function setVideoTime(video: HTMLVideoElement, time: number) {
  video.currentTime = time;
}

export function setVideoMuted(video: HTMLVideoElement, muted: boolean) {
  video.muted = muted;
}

export function setVideoVolume(video: HTMLVideoElement, volume: number) {
  video.volume = volume;
  video.muted = volume === 0;
}

export function setCaptionMode(track: TextTrack, showing: boolean) {
  track.mode = showing ? "showing" : "disabled";
}
