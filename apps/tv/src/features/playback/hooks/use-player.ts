import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { Target, Version } from "@/features/playback/types/playback";
import type { Preferences } from "@/features/settings/types/preferences";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import { preferredVersion, playerError } from "@/features/playback/utils/player-format";
import { watchPreferredTracks } from "@/features/playback/utils/preferred-tracks";
import { htmlVideo } from "@/features/playback/services/html-video-engine";
import { PlaybackSession } from "@/features/playback/services/playback-session";

export function usePlayer({
  api,
  target: { id, kind, profileId },
  preferences,
  exit,
  next,
  menuOpen,
}: {
  api: AuthenticatedClient;
  target: Target;
  preferences: Preferences;
  exit: () => void;
  next?: () => void;
  menuOpen: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const owner = useRef<PlaybackSession | null>(null);
  const [sessionKey, setSessionKey] = useState<PlaybackSession | null>(null);
  const chosen = useRef("");
  const moving = useRef(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [rate, setRate] = useState(1);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const deadline = useRef(0);
  const advance = useEffectEvent(() => {
    if (!document.hidden && !menuOpen && next) void moveTo(next);
  });
  const counting = countdown !== null;

  useEffect(() => {
    if (!counting) return;
    const timeout = window.setInterval(() => {
      const remaining = Math.ceil((deadline.current - Date.now()) / 1000);
      if (remaining <= 0) {
        window.clearInterval(timeout);
        setCountdown(null);
        advance();
      } else setCountdown(remaining);
    }, 250);
    function stopWhenHidden() {
      if (document.hidden) setCountdown(null);
    }
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      window.clearInterval(timeout);
      document.removeEventListener("visibilitychange", stopWhenHidden);
    };
  }, [counting]);

  useEffect(() => {
    const element = video.current;
    if (element) return watchPreferredTracks(element, preferences.audio, preferences.subtitles);
  }, [preferences.audio, preferences.subtitles]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const abort = new AbortController();
    const session = new PlaybackSession(htmlVideo(element), api, { id, kind, profileId });
    owner.current = session;
    setSessionKey(session);
    void session
      .versions(abort.signal)
      .then(async (items) => {
        if (abort.signal.aborted) return;
        setVersions(items);
        const first =
          items.find((version) => version.id === chosen.current) ??
          preferredVersion(items, element);
        if (!first) {
          setError("El servidor no ofrece versiones para este título.");
          return;
        }
        chosen.current = first.id;
        setSelected(first.id);
        await session.start(first.id);
      })
      .catch((error: unknown) => {
        if (!abort.signal.aborted) setError(playerError(error));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => {
      abort.abort();
      owner.current = null;
      void session.dispose();
    };
  }, [api, id, kind, profileId, attempt]);

  const run = useCallback((action: (session: PlaybackSession) => Promise<void>) => {
    const session = owner.current;
    if (!session) return;
    void action(session).catch((error: unknown) => {
      if (owner.current === session) setError(playerError(error));
    });
  }, []);
  function changeVersion(fileId: string) {
    const session = owner.current;
    if (!session || !fileId || loading || selected === fileId) return;
    chosen.current = fileId;
    setSelected(fileId);
    setLoading(true);
    setError("");
    setEnded(false);
    setCountdown(null);
    void session
      .start(fileId)
      .catch((error: unknown) => {
        if (owner.current === session) setError(playerError(error));
      })
      .finally(() => {
        if (owner.current === session) setLoading(false);
      });
  }

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented || loading || leaving || menuOpen) return;
      const name = event.key;
      const code = event.keyCode;
      if (name === "MediaPlayPause" || code === 10252) run((session) => session.toggle());
      else if (name === "MediaPlay" || code === 415) run((session) => session.toggle("play"));
      else if (name === "MediaPause" || code === 19) run((session) => session.toggle("pause"));
      else if (name === "MediaStop" || code === 413) exit();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [exit, leaving, loading, menuOpen, run]);
  const pauseForSeek = useCallback(() => {
    if (owner.current === sessionKey) run((session) => session.toggle("pause"));
  }, [run, sessionKey]);
  const restoreAfterSeek = useCallback((resume: boolean) => {
    if (owner.current === sessionKey)
      run((session) => session.toggle(resume ? "play" : "pause"));
  }, [run, sessionKey]);
  const applySeek = useCallback(async (
    value: number,
    resume: boolean | null,
    current: () => boolean,
  ) => {
    const session = sessionKey;
    const valid = () => current() && owner.current === session;
    if (!session || !valid()) return;
    try {
      await session.seek(value, valid);
      if (valid()) {
        setPosition(video.current?.currentTime ?? value);
        if (resume !== null) await session.toggle(resume ? "play" : "pause", valid);
      }
    } catch (error: unknown) {
      if (valid()) setError(playerError(error));
    }
  }, [sessionKey]);
  function retry() {
    setError("");
    setLoading(true);
    setDuration(0);
    setPosition(0);
    setEnded(false);
    setCountdown(null);
    setAttempt((current) => current + 1);
  }
  function cancelAutoplay() {
    setCountdown(null);
  }
  async function moveTo(action: () => void) {
    const session = owner.current;
    if (!session || loading || moving.current) return;
    moving.current = true;
    setLeaving(true);
    cancelAutoplay();
    await session.dispose();
    if (owner.current === session) action();
  }
  function replay() {
    cancelAutoplay();
    run(async (session) => {
      await session.seek(0);
      await session.toggle("play");
    });
  }
  function changeRate(value: number) {
    if (!video.current) return;
    video.current.defaultPlaybackRate = value;
    video.current.playbackRate = value;
    setRate(value);
  }

  const videoEvents = {
    onPlay() {
      setPlaying(true);
      setCountdown(null);
      setEnded(false);
      setError("");
    },
    onPlaying() {
      setBuffering(false);
    },
    onWaiting() {
      setBuffering(true);
    },
    onSeeked() {
      setBuffering(false);
    },
    onPause() {
      setPlaying(false);
      setBuffering(false);
      if (!moving.current) void owner.current?.save();
    },
    onDurationChange() {
      const duration = video.current?.duration ?? 0;
      setDuration(Number.isFinite(duration) ? duration : 0);
    },
    onTimeUpdate() {
      setPosition(video.current?.currentTime ?? 0);
    },
    onEnded() {
      setPlaying(false);
      setBuffering(false);
      setEnded(true);
      if (preferences.autoplay && next && !document.hidden && !menuOpen && !leaving) {
        deadline.current = Date.now() + 10000;
        setCountdown(10);
      }
      void owner.current?.save(true);
    },
    onError() {
      run(async (session) => {
        if (!(await session.recover())) throw new Error("MEDIA_FAILED");
      });
    },
  };

  return {
    video,
    sessionKey,
    videoEvents,
    loading,
    leaving,
    playing,
    buffering,
    position,
    duration,
    error,
    ended,
    countdown,
    versions,
    selected,
    changeVersion,
    rate,
    changeRate,
    moveTo,
    replay,
    pauseForSeek,
    restoreAfterSeek,
    applySeek,
    retry,
    cancelAutoplay,
    toggle: () => run((session) => session.toggle()),
  };
}
