import { useEffect, useEffectEvent, useRef, useState } from "react";
import { isAxiosError } from "axios";
import type { HttpResponse } from "@/types/http.types";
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

type RefreshResult = "replaced" | "kept" | "failed" | "cancelled";

const BUFFERING_RETRY_DELAY_MS = 8_000;
const RETRY_RESET_PROGRESS_SECONDS = 5;

export function usePlayerSession(video: React.RefObject<HTMLVideoElement | null>) {
  const { mutateAsync: authorize, error, isPending } = useFetchPlayback();
  const { mutateAsync: update } = useSaveWatchProgress();
  const { mutateAsync: heartbeat } = usePlaybackHeartbeat();
  const { mutateAsync: finish } = useEndPlayback();
  const client = useQueryClient();
  const active = useRef<ActiveSource | null>(null);
  const switching = useRef(false);
  const mounted = useRef(false);
  const refreshing = useRef<Promise<RefreshResult> | null>(null);
  const generation = useRef(0);
  const pendingPosition = useRef<number | null>(null);
  const leaseTouched = useRef(0);
  const position = useRef(0);
  const wantsToPlay = useRef(false);
  const recoveryBlocked = useRef(false);
  const recoveryFailures = useRef(0);
  const needsSource = useRef(false);
  const lastMediaRetry = useRef<number | null>(null);
  const [source, setSource] = useState<ActiveSource | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [mediaFailure, setMediaFailure] = useState<Error | null>(null);
  const [buffering, setBuffering] = useState(false);

  function setActive(value: ActiveSource | null) {
    active.current = value;
    pendingPosition.current = value?.position ?? null;
    if (value) position.current = value.position;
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
    const savedPosition =
      pendingPosition.current ?? (current.error ? position.current : current.currentTime);
    await update({ sessionId: session.sessionId, position: savedPosition, completed }).catch(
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
    const operation = ++generation.current;
    setFailure(null);
    recoveryBlocked.current = false;
    recoveryFailures.current = 0;
    needsSource.current = false;
    try {
      await refreshing.current;
      if (!mounted.current || generation.current !== operation) return false;
      const previous = active.current;
      const resumePosition =
        pendingPosition.current ??
        (video.current?.error ? position.current : video.current?.currentTime);
      const autoPlay = !preserve || !video.current?.paused;
      if (previous) await save(false, true);
      if (!mounted.current || generation.current !== operation) return false;
      const { data } = await authorize({ ...target, fileId, previousId: previous?.sessionId });
      if (!mounted.current || generation.current !== operation) {
        await finish(data.sessionId).catch(() => undefined);
        return false;
      }
      leaseTouched.current = Date.now();
      position.current = preserve && resumePosition !== undefined ? resumePosition : data.position;
      wantsToPlay.current = autoPlay;
      lastMediaRetry.current = null;
      setMediaFailure(null);
      setActive({
        ...data,
        target,
        fileId,
        autoPlay,
        position: preserve && resumePosition !== undefined ? resumePosition : data.position,
        expiresAt: Date.now() + data.expiresIn * 1000,
      });
      return true;
    } catch (reason) {
      if (mounted.current && generation.current === operation) setFailure(reason);
      return false;
    } finally {
      switching.current = false;
    }
  }

  async function stop() {
    generation.current++;
    const entry = active.current;
    if (!entry) return;
    const saved = save();
    setActive(null);
    await saved;
    await finish(entry.sessionId).catch(() => undefined);
    invalidate();
  }

  // Heartbeats and user actions share one request, including at most one reauthorization.
  async function refresh(
    renewSource: boolean,
    deferRecoveryWhenHidden = false,
  ): Promise<RefreshResult> {
    if (renewSource) needsSource.current = true;
    if (refreshing.current) {
      const previous = active.current;
      const result = await refreshing.current;
      // A non-renewing heartbeat may finish while a failed range read needs a new URL.
      if (result === "kept" && renewSource && previous && active.current === previous)
        return refresh(true, deferRecoveryWhenHidden);
      return result;
    }
    const entry = active.current;
    const element = video.current;
    if (!entry || !element || switching.current) return "cancelled";
    const isCurrent = () => mounted.current && active.current === entry && !switching.current;
    const request = (async (): Promise<RefreshResult> => {
      try {
        let replacement: PlaybackSource | undefined;
        let source;
        try {
          const result = await heartbeat({ sessionId: entry.sessionId, renew: renewSource });
          source = result.data;
        } catch (reason) {
          const code = isAxiosError<HttpResponse<null>>(reason)
            ? reason.response?.data?.message
            : reason instanceof Error
              ? reason.message
              : undefined;
          if (code !== "PLAYBACK_EXPIRED" || !isCurrent()) throw reason;
          needsSource.current = true;
          // Don't interrupt buffered playback to recover an expired lease in the background.
          if (deferRecoveryWhenHidden && document.hidden) return "cancelled";
          const result = await authorize({
            ...entry.target,
            fileId: entry.fileId,
            previousId: entry.sessionId,
          });
          replacement = result.data;
          if (!isCurrent()) {
            await finish(replacement.sessionId).catch(() => undefined);
            return "cancelled";
          }
          source = replacement;
        }
        if (!isCurrent()) return "cancelled";
        if (renewSource && !source) throw new Error("INVALID_PLAYBACK_SOURCE");
        leaseTouched.current = Date.now();
        if (source || !needsSource.current) {
          recoveryBlocked.current = false;
          recoveryFailures.current = 0;
          setFailure(null);
        }
        if (source) {
          needsSource.current = false;
          const resumePosition =
            pendingPosition.current ?? (element.error ? position.current : element.currentTime);
          setActive({
            ...entry,
            ...source,
            sessionId: replacement?.sessionId ?? entry.sessionId,
            position: Number.isFinite(resumePosition) ? resumePosition : position.current,
            autoPlay: wantsToPlay.current && !element.ended && !document.hidden,
            expiresAt: Date.now() + source.expiresIn * 1000,
          });
        }
        return source ? "replaced" : "kept";
      } catch (reason) {
        if (isCurrent()) {
          const status = isAxiosError(reason) ? reason.response?.status : undefined;
          const code = isAxiosError<HttpResponse<null>>(reason)
            ? reason.response?.data?.message
            : reason instanceof Error
              ? reason.message
              : undefined;
          recoveryFailures.current++;
          const terminal =
            (status !== undefined &&
              status >= 400 &&
              status < 500 &&
              status !== 408 &&
              status !== 429) ||
            [
              "STREAM_LIMIT",
              "FORBIDDEN",
              "UNAUTHORIZED",
              "NOT_FOUND",
              "INVALID_PLAYBACK_SOURCE",
            ].includes(code ?? "");
          recoveryBlocked.current = terminal || recoveryFailures.current >= 3;
          setFailure(reason);
        }
        return "failed";
      }
    })();
    refreshing.current = request;
    try {
      return await request;
    } finally {
      if (refreshing.current === request) refreshing.current = null;
    }
  }

  const tick = useEffectEvent(async () => {
    const element = video.current;
    if (!active.current || !element || switching.current || recoveryBlocked.current) return;
    if (document.hidden && (element.paused || element.ended || needsSource.current)) return;
    // A healthy stream is never reloaded just because its URL expires.
    const result = await refresh(needsSource.current, true);
    if ((result === "kept" || result === "replaced") && !element.paused) await save();
  });

  async function renew(force = false) {
    const entry = active.current;
    if (!entry || switching.current) return "cancelled" as const;
    if (
      !force &&
      !needsSource.current &&
      entry.expiresAt > Date.now() + 45_000 &&
      Date.now() - leaseTouched.current < 55_000
    )
      return "kept" as const;
    recoveryBlocked.current = false;
    recoveryFailures.current = 0;
    return refresh(true);
  }

  const recoverMedia = useEffectEvent(async (networkProblem: boolean) => {
    const entry = active.current;
    const element = video.current;
    if (!entry || !element || switching.current) return;
    const mayBeExpired =
      needsSource.current ||
      entry.expiresAt <= Date.now() + 45_000 ||
      Date.now() - leaseTouched.current >= 55_000;
    if (!networkProblem && !mayBeExpired) {
      setMediaFailure(new Error("INCOMPATIBLE_VIDEO"));
      return;
    }
    // A fresh URL doesn't guarantee a healthy download. Retry once until video advances again.
    if (lastMediaRetry.current !== null) {
      setBuffering(false);
      setMediaFailure(new Error("PLAYBACK_INTERRUPTED"));
      return;
    }
    lastMediaRetry.current =
      pendingPosition.current ?? (element.error ? position.current : element.currentTime);
    const result = await renew(true);
    if (result === "failed" && active.current === entry) setBuffering(false);
  });

  const endOnUnmount = useEffectEvent((position: number | undefined) => {
    generation.current++;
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
    let stalledTimer: number | undefined;
    let recoveringMedia = false;
    const clearStallTimer = () => {
      window.clearTimeout(stalledTimer);
      stalledTimer = undefined;
    };
    const clearBuffering = () => {
      clearStallTimer();
      setBuffering(false);
    };
    const recover = async (networkProblem: boolean) => {
      if (recoveringMedia) return;
      recoveringMedia = true;
      try {
        await recoverMedia(networkProblem);
      } finally {
        recoveringMedia = false;
      }
    };
    const waiting = () => {
      const entry = active.current;
      if (
        !entry ||
        !element ||
        element.paused ||
        element.ended ||
        element.error ||
        element.readyState >= element.HAVE_FUTURE_DATA
      )
        return;
      setBuffering(true);
      if (document.hidden || stalledTimer !== undefined) return;
      stalledTimer = window.setTimeout(() => {
        stalledTimer = undefined;
        if (
          active.current !== entry ||
          document.hidden ||
          element.paused ||
          element.ended ||
          element.error ||
          element.readyState >= element.HAVE_FUTURE_DATA
        )
          return;
        void recover(true);
      }, BUFFERING_RETRY_DELAY_MS);
    };
    const failed = () => {
      clearBuffering();
      if (element?.error) void recover(element.error.code === element.error.MEDIA_ERR_NETWORK);
    };
    const monitor = () => {
      if (
        element &&
        pendingPosition.current === null &&
        !element.error &&
        Number.isFinite(element.currentTime)
      ) {
        position.current = element.currentTime;
        if (
          lastMediaRetry.current !== null &&
          !element.paused &&
          !element.seeking &&
          element.readyState >= element.HAVE_FUTURE_DATA &&
          element.currentTime >= lastMediaRetry.current + RETRY_RESET_PROGRESS_SECONDS
        )
          lastMediaRetry.current = null;
      }
    };
    const resumed = () => {
      clearBuffering();
      setMediaFailure(null);
    };
    const playing = () => {
      wantsToPlay.current = true;
    };
    const paused = () => {
      clearBuffering();
      if (!element?.error) wantsToPlay.current = false;
    };
    const foreground = () => {
      if (!document.hidden) {
        void tick();
        waiting();
      }
    };
    element?.addEventListener("timeupdate", monitor);
    element?.addEventListener("play", playing);
    element?.addEventListener("pause", paused);
    element?.addEventListener("waiting", waiting);
    element?.addEventListener("playing", resumed);
    element?.addEventListener("ended", clearBuffering);
    element?.addEventListener("emptied", clearBuffering);
    element?.addEventListener("error", failed);
    document.addEventListener("visibilitychange", foreground);
    const timer = window.setInterval(() => void tick(), 20_000);
    return () => {
      mounted.current = false;
      element?.removeEventListener("timeupdate", monitor);
      element?.removeEventListener("play", playing);
      element?.removeEventListener("pause", paused);
      element?.removeEventListener("waiting", waiting);
      element?.removeEventListener("playing", resumed);
      element?.removeEventListener("ended", clearBuffering);
      element?.removeEventListener("emptied", clearBuffering);
      element?.removeEventListener("error", failed);
      clearStallTimer();
      document.removeEventListener("visibilitychange", foreground);
      window.clearInterval(timer);
      endOnUnmount(position.current);
    };
  }, [video]);

  const origin = useConnectionStore((state) => state.url);
  const url = source && origin ? new URL(source.url, origin).href : undefined;
  const previousUrl = useRef<string | undefined>(undefined);
  useEffect(() => {
    // Two signatures issued in the same second can be identical; React won't reset src then.
    if (url && url === previousUrl.current) video.current?.load();
    previousUrl.current = url;
  }, [source, url, video]);

  return {
    source,
    url,
    buffering,
    start,
    save,
    stop,
    renew,
    ready() {
      pendingPosition.current = null;
    },
    error: failure ?? mediaFailure ?? error,
    isPending,
  };
}
