export const KEYBOARD_SEEK_SECONDS = 5;

export function setVideoTime(video: HTMLVideoElement, time: number) {
  video.currentTime = time;
}

export function seekVideoBy(video: HTMLVideoElement, offset: number) {
  if (!Number.isFinite(video.duration)) return;
  setVideoTime(video, Math.max(0, Math.min(video.duration, video.currentTime + offset)));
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
