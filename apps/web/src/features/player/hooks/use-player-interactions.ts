import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  KEYBOARD_SEEK_SECONDS,
  seekVideoBy,
  setVideoMuted,
  setVideoVolume,
} from "@/features/player/utils/video-dom";

export function usePlayerInteractions(
  container: RefObject<HTMLDivElement | null>,
  video: RefObject<HTMLVideoElement | null>,
) {
  const [paused, setPaused] = useState(true);
  const [visible, setVisible] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const timeout = useRef(0);

  function wake() {
    setVisible(true);
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setVisible(false), 5_000);
  }
  function toggle() {
    const element = video.current;
    if (!element?.currentSrc) return;
    if (element.paused) void element.play().catch(() => undefined);
    else element.pause();
    wake();
  }
  function seek(offset: number) {
    const element = video.current;
    if (element) seekVideoBy(element, offset);
    wake();
  }
  function mute() {
    if (video.current) setVideoMuted(video.current, !video.current.muted);
  }
  function changeVolume(value: number) {
    if (!video.current) return;
    setVideoVolume(video.current, value);
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void container.current?.requestFullscreen?.().catch(() => undefined);
  }
  function togglePip() {
    if (document.pictureInPictureElement)
      void document.exitPictureInPicture().catch(() => undefined);
    else void video.current?.requestPictureInPicture?.().catch(() => undefined);
  }
  const keyboard = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.target instanceof Element &&
        event.target.closest(
          'input, select, textarea, [contenteditable], [role="listbox"], [role="option"], [role^="menuitem"], [role="dialog"]',
        ))
    )
      return;
    // Sliders keep their navigation keys, but must not trap player shortcuts.
    if (
      event.target instanceof Element &&
      event.target.closest('[role="slider"]') &&
      ![" ", "k", "m", "f"].includes(event.key)
    )
      return;
    if (
      event.key === " " &&
      event.target instanceof Element &&
      event.target.closest('button, a, [role="button"]')
    )
      return;
    const keys: Record<string, () => void> = {
      " ": toggle,
      k: toggle,
      ArrowLeft: () => seek(-KEYBOARD_SEEK_SECONDS),
      ArrowRight: () => seek(KEYBOARD_SEEK_SECONDS),
      m: mute,
      f: toggleFullscreen,
    };
    const action = keys[event.key];
    if (action) {
      event.preventDefault();
      if (!event.repeat || (event.key !== " " && event.key !== "k")) action();
    }
  });
  const playbackChanged = useEffectEvent(() => {
    if (video.current) setPaused(video.current.paused);
    wake();
  });
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const mode = () => setFullscreen(document.fullscreenElement === container.current);
    const playback = () => playbackChanged();
    playback();
    const sound = () => {
      setVolume(element.volume);
      setMuted(element.muted);
    };
    const key = (event: KeyboardEvent) => keyboard(event);
    window.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", mode);
    element.addEventListener("playing", playback);
    element.addEventListener("pause", playback);
    element.addEventListener("volumechange", sound);
    return () => {
      window.clearTimeout(timeout.current);
      window.removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", mode);
      element.removeEventListener("playing", playback);
      element.removeEventListener("pause", playback);
      element.removeEventListener("volumechange", sound);
    };
  }, [container, video]);
  return {
    paused,
    visible,
    fullscreen,
    volume,
    muted,
    wake,
    toggle,
    seek,
    mute,
    changeVolume,
    toggleFullscreen,
    togglePip,
  };
}
