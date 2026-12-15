import type { PlaybackEngine } from "../types/playback-engine";

export function htmlVideo(video: HTMLVideoElement): PlaybackEngine {
  return {
    load(url, signal) {
      return new Promise<void>((resolve, reject) => {
        function ready() {
          cleanup();
          resolve();
        }
        function failed() {
          cleanup();
          reject(new Error("MEDIA_FAILED"));
        }
        function aborted() {
          cleanup();
          reject(new DOMException("Aborted", "AbortError"));
        }
        const timeout = window.setTimeout(failed, 20000);
        function cleanup() {
          window.clearTimeout(timeout);
          video.removeEventListener("loadedmetadata", ready);
          video.removeEventListener("error", failed);
          signal.removeEventListener("abort", aborted);
        }
        if (signal.aborted) {
          aborted();
          return;
        }
        video.addEventListener("loadedmetadata", ready, { once: true });
        video.addEventListener("error", failed, { once: true });
        signal.addEventListener("abort", aborted, { once: true });
        video.src = url;
        video.load();
      });
    },
    play: () => video.play(),
    pause: () => video.pause(),
    seek: (seconds) => {
      video.currentTime = seconds;
    },
    position: () => video.currentTime,
    duration: () => video.duration,
    paused: () => video.paused,
    release: () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    },
  };
}
