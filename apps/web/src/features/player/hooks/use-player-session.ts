import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useEndPlayback,
  useFetchPlayback,
  usePlaybackHeartbeat,
  useSaveWatchProgress,
} from "@/features/player/hooks/use-playback-requests";
import type { PlaybackSource, PlaybackTarget } from "@/features/player/types/playback.types";
import { useConnectionStore } from "@/stores/connection-store";

interface ActiveSource extends PlaybackSource {
  fileId: string;
  target: PlaybackTarget;
  expiresAt: number;
  autoPlay: boolean;
}

export function usePlayerSession(video: React.RefObject<HTMLVideoElement | null>) {
  const { mutateAsync: authorize, error, isPending } = useFetchPlayback();
  const { mutateAsync: update } = useSaveWatchProgress();
  const { mutateAsync: heartbeat } = usePlaybackHeartbeat();
  const { mutateAsync: finish } = useEndPlayback();
  const client = useQueryClient();
  const active = useRef<ActiveSource | null>(null);
  const switching = useRef(false);
  const mounted = useRef(false);
  const [source, setSource] = useState<ActiveSource | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  function setActive(value: ActiveSource | null) {
    active.current = value;
    setSource(value);
  }

  async function save(completed = false, force = false) {
    const session = active.current;
    const current = video.current;
    if (
      !session ||
      !current ||
      (!force && switching.current) ||
      !Number.isFinite(current.currentTime)
    )
      return;
    await update({ sessionId: session.sessionId, position: current.currentTime, completed }).catch(
      () => undefined,
    );
  }

  function invalidate() {
    void client.invalidateQueries({ queryKey: ["home"] });
    void client.invalidateQueries({ queryKey: ["media"] });
  }

  async function start(target: PlaybackTarget, fileId: string, preserve = false) {
    if (switching.current) return false;
    switching.current = true;
    setFailure(null);
    const previous = active.current;
    const position = video.current?.currentTime;
    const autoPlay = !preserve || !video.current?.paused;
    try {
      if (previous) await save(false, true);
      const { data } = await authorize({ ...target, fileId, previousId: previous?.sessionId });
      if (!mounted.current) {
        await finish(data.sessionId).catch(() => undefined);
        return false;
      }
      setActive({
        ...data,
        target,
        fileId,
        autoPlay,
        position: preserve && position !== undefined ? position : data.position,
        expiresAt: Date.now() + data.expiresIn * 1000,
      });
      return true;
    } catch (reason) {
      if (mounted.current) setFailure(reason);
      return false;
    } finally {
      switching.current = false;
    }
  }

  async function stop() {
    const entry = active.current;
    if (!entry) return;
    await save();
    active.current = null;
    await finish(entry.sessionId).catch(() => undefined);
    invalidate();
  }

  const tick = useEffectEvent(async () => {
    const entry = active.current;
    if (!entry || switching.current) return;
    const element = video.current;
    // Renew on paused long-lived sources at play/seek if needed; avoid reloading an actively buffered video here.
    try {
      await heartbeat({ sessionId: entry.sessionId, renew: false });
    } catch (reason) {
      if (active.current === entry && mounted.current) setFailure(reason);
      return;
    }
    if (!element?.paused && active.current === entry) await save();
  });

  async function renew(force = false) {
    const entry = active.current;
    const element = video.current;
    if (!entry || !element || switching.current || (!force && entry.expiresAt > Date.now() + 5_000))
      return;
    switching.current = true;
    try {
      const { data } = await heartbeat({ sessionId: entry.sessionId, renew: true });
      if (data && mounted.current && active.current === entry)
        setActive({
          ...entry,
          ...data,
          position: element.currentTime || entry.position,
          autoPlay: true,
          expiresAt: Date.now() + data.expiresIn * 1000,
        });
    } catch (reason) {
      if (mounted.current) setFailure(reason);
    } finally {
      switching.current = false;
    }
  }

  const endOnUnmount = useEffectEvent((position: number | undefined) => {
    const entry = active.current;
    if (entry) {
      active.current = null;
      const pending =
        position === undefined
          ? Promise.resolve()
          : update({ sessionId: entry.sessionId, position, completed: false }).catch(
              () => undefined,
            );
      void pending.then(() => finish(entry.sessionId)).catch(() => undefined);
      invalidate();
    }
  });

  useEffect(() => {
    mounted.current = true;
    const element = video.current;
    let position = element?.currentTime;
    const monitor = () => {
      position = element?.currentTime;
    };
    element?.addEventListener("timeupdate", monitor);
    const timer = window.setInterval(() => void tick(), 20_000);
    return () => {
      mounted.current = false;
      element?.removeEventListener("timeupdate", monitor);
      window.clearInterval(timer);
      endOnUnmount(position);
    };
  }, [video]);

  const origin = useConnectionStore((state) => state.url);
  return {
    source,
    url: source && origin ? new URL(source.url, origin).href : undefined,
    start,
    save,
    stop,
    renew,
    error: failure ?? error,
    isPending,
  };
}
