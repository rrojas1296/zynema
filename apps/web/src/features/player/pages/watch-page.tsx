import { ArrowLeft, Captions, LoaderCircle, Play, Settings } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { EMPTY_SELECT_VALUE, SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { useFetchMedia } from "@/features/catalog/hooks/use-catalog";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import type { Episode } from "@/features/catalog/types/catalog.types";
import { mediaPath, watchPath } from "@/features/catalog/utils/media-links";
import { PlayerControls } from "@/features/player/components/player-controls";
import { PlayerEpisodePanel } from "@/features/player/components/player-episode-panel";
import { PlayerProgress } from "@/features/player/components/player-progress";
import { useAutoplayCountdown } from "@/features/player/hooks/use-autoplay-countdown";
import { useFetchVersions, useLoadVersions } from "@/features/player/hooks/use-playback-requests";
import { usePlayerInteractions } from "@/features/player/hooks/use-player-interactions";
import { usePlayerSession } from "@/features/player/hooks/use-player-session";
import type { PlaybackTarget } from "@/features/player/types/playback.types";
import { compatibleVersions, preferredVersion } from "@/features/player/utils/version-selection";
import { setCaptionMode, setVideoTime } from "@/features/player/utils/video-dom";
import {
  audioTracks,
  matchesLanguage,
  selectAudioTrack,
} from "@/features/player/utils/native-tracks";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useFetchPreferences } from "@/features/account/hooks/use-account";

export function WatchPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: route = "" } = useParams();
  const [params] = useSearchParams();
  const match = /^(movie|episode)-(.+)$/.exec(route);
  const profileId = useAuthStore((state) => state.profileId) ?? "";
  const id = match?.[2] ?? "";
  const kind = match?.[1] === "episode" ? "episode" : "movie";
  const seriesId = params.get("series") ?? "";
  const type = kind === "episode" ? "SERIES" : "MOVIE";
  const mediaId = kind === "episode" ? seriesId : id;
  const validRoute = Boolean(
    match && z.uuid().safeParse(id).success && z.uuid().safeParse(mediaId).success,
  );
  const detail = useFetchMedia(type, mediaId, useMetadataLocale(), profileId, validRoute);
  const target: PlaybackTarget = { kind, id: validRoute ? id : "", profileId };
  const versions = useFetchVersions(target);
  const loadVersions = useLoadVersions();
  const preferences = useFetchPreferences();
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const session = usePlayerSession(video);
  const controls = usePlayerInteractions(container, video);
  const [buffering, setBuffering] = useState(false);
  const [panel, setPanel] = useState(false);
  const [settings, setSettings] = useState(false);
  const [ended, setEnded] = useState(false);
  const [browserError, setBrowserError] = useState<unknown>(null);
  const [hasCaptions, setHasCaptions] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [audioOptions, setAudioOptions] = useState<{ value: number; name: string }[]>([]);
  const [subtitleOptions, setSubtitleOptions] = useState<{ value: number; name: string }[]>([]);
  const [audioIndex, setAudioIndex] = useState(0);
  const [subtitleIndex, setSubtitleIndex] = useState(-1);
  const media = detail.data?.data;
  const episodes =
    media?.seasons.flatMap((season) =>
      season.episodes.map((episode) => ({ ...episode, season: season.number })),
    ) ?? [];
  const currentIndex = episodes.findIndex((episode) => episode.id === id);
  const current = episodes[currentIndex];
  const episodeReady = kind !== "episode" || Boolean(current);
  const automaticAttempt = useRef("");
  const autoStart = useEffectEvent(() => {
    if (
      !validRoute ||
      !profileId ||
      !episodeReady ||
      !versions.isSuccess ||
      preferences.isPending ||
      session.isPending
    )
      return;
    const active = session.source?.target;
    if (active?.id === id && active.kind === kind && active.profileId === profileId) return;
    const attempt = `${profileId}:${kind}:${id}`;
    if (automaticAttempt.current === attempt) return;
    automaticAttempt.current = attempt;
    start();
  });
  useEffect(() => {
    autoStart();
  }, [
    id,
    kind,
    profileId,
    validRoute,
    episodeReady,
    versions.isSuccess,
    preferences.isPending,
    session.isPending,
  ]);
  const previous = currentIndex > 0 ? episodes[currentIndex - 1] : undefined;
  const next = currentIndex >= 0 ? episodes[currentIndex + 1] : undefined;
  const candidates = compatibleVersions(versions.data?.data ?? [], null);
  const countdown = useAutoplayCountdown(
    ended && Boolean(next) && (preferences.data?.data.autoplay ?? true),
    () => {
      if (next) void changeEpisode(next);
    },
  );
  const back = mediaPath(type, mediaId);
  const show = controls.paused || controls.visible || panel || settings || ended || !session.source;

  async function changeEpisode(episode: Episode) {
    countdown.cancel();
    setBrowserError(null);
    const target: PlaybackTarget = { profileId, kind: "episode", id: episode.id };
    try {
      const result = await loadVersions(target);
      const version = preferredVersion(
        compatibleVersions(result.data, video.current),
        preferences.data?.data.quality,
      );
      if (!version) throw new Error("INCOMPATIBLE_VIDEO");
      if (await session.start(target, version.id)) {
        setEnded(false);
        setPanel(false);
        await navigate(watchPath("episode", episode.id, seriesId), { replace: true });
      }
    } catch (error) {
      setBrowserError(error);
    }
  }

  async function leave() {
    countdown.cancel();
    await session.stop();
    await navigate(back);
  }

  function start() {
    setBrowserError(null);
    const version = preferredVersion(candidates, preferences.data?.data.quality);
    if (version) void session.start(target, version.id);
    else setBrowserError(new Error("INCOMPATIBLE_VIDEO"));
  }

  if (!profileId) return <Navigate to="/profiles" replace />;
  if (!validRoute) return <Navigate to="/home" replace />;
  return (
    <div
      ref={container}
      className={cn(
        "relative size-full min-h-dvh overflow-hidden bg-black text-white",
        !show && controls.fullscreen && "cursor-none",
      )}
      onPointerMove={controls.wake}
      onTouchStart={controls.wake}
    >
      <video
        ref={video}
        className="absolute inset-0 size-full object-contain"
        src={session.url}
        autoPlay={session.source?.autoPlay ?? false}
        playsInline
        preload="metadata"
        aria-label={media?.title ?? t("player.play")}
        onClick={controls.toggle}
        onLoadedMetadata={(event) => {
          const element = event.currentTarget;
          if (session.source && Number.isFinite(element.duration))
            element.currentTime = Math.min(
              session.source.position,
              Math.max(0, element.duration - 0.1),
            );
          const preferred = preferences.data?.data.subtitles ?? "es";
          const subtitles = Array.from(element.textTracks);
          const selected = subtitles.findIndex((track) =>
            matchesLanguage(track.language, preferred),
          );
          subtitles.forEach((track, index) => setCaptionMode(track, index === selected));
          setSubtitleOptions(
            subtitles.map((track, value) => ({
              value,
              name: track.label || track.language || String(value + 1),
            })),
          );
          setSubtitleIndex(selected);
          setHasCaptions(subtitles.length > 0);
          setCaptions(selected >= 0);
          const audio = audioTracks(element);
          const custom = audio.findIndex((track) =>
            matchesLanguage(track.language, preferences.data?.data.audio ?? "es"),
          );
          const defaultIndex = Math.max(
            0,
            audio.findIndex((track) => track.enabled),
          );
          const chosen = custom >= 0 ? custom : defaultIndex;
          if (audio.length) selectAudioTrack(element, chosen);
          setAudioIndex(chosen);
          setAudioOptions(
            audio.map((track, value) => ({
              value,
              name: track.label || track.language || String(value + 1),
            })),
          );
          if (session.source?.autoPlay) void element.play().catch(() => undefined);
        }}
        onPlay={() => void session.renew()}
        onPause={() => {
          if (!video.current?.ended) void session.save();
        }}
        onWaiting={() => setBuffering(true)}
        onSeeking={() => {
          setBuffering(true);
          void session.renew();
        }}
        onPlaying={() => setBuffering(false)}
        onSeeked={() => setBuffering(false)}
        onStalled={() => setBuffering(true)}
        onError={() => {
          setBuffering(false);
          if (session.source && session.source.expiresAt <= Date.now() + 5_000)
            void session.renew(true);
          else if (session.source) setBrowserError(new Error("INCOMPATIBLE_VIDEO"));
        }}
        onEnded={() => {
          setBuffering(false);
          void session.save(true);
          setEnded(true);
          if (next) countdown.begin();
        }}
      />
      <header
        className={cn(
          "absolute inset-x-0 top-0 z-10 flex items-start gap-3 bg-linear-to-b from-black/90 to-transparent p-4 transition-opacity motion-reduce:transition-none",
          !show &&
            "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100",
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={t("common.back")}
          aria-label={t("common.back")}
          onClick={() => void leave()}
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0">
          <Link
            to={back}
            onClick={(event) => {
              if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
                event.preventDefault();
                void leave();
              }
            }}
            className="block max-w-full truncate font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {media?.title ?? "Zynema"}
          </Link>
          {current ? (
            <p className="truncate text-sm text-muted-foreground">
              {t("catalog.season", { number: current.season })} ·{" "}
              {t("catalog.episode", { number: current.number })} {current.title}
            </p>
          ) : null}
        </div>
      </header>
      {!session.source && !ended ? (
        <div className="absolute inset-0 grid place-items-center px-5">
          <div className="grid justify-items-center gap-3">
            <Feedback error={versions.error ?? detail.error ?? browserError ?? session.error} />
            <Button
              type="button"
              disabled={
                versions.isPending || session.isPending || Boolean(kind === "episode" && !current)
              }
              onClick={start}
            >
              <Play aria-hidden="true" />
              {t(versions.isPending || session.isPending ? "common.loading" : "player.play")}
            </Button>
          </div>
        </div>
      ) : null}
      {buffering && session.source && !ended ? (
        <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
          <LoaderCircle
            className="size-8 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span className="sr-only">{t("common.loading")}</span>
        </div>
      ) : null}
      {ended ? (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/75 px-5">
          <div className="max-w-sm space-y-3 text-center">
            {next?.still ? (
              <img
                src={next.still}
                alt=""
                className="mx-auto aspect-video w-48 rounded-md object-cover"
                referrerPolicy="no-referrer"
              />
            ) : null}
            <h2 className="text-xl font-semibold">
              {next
                ? next.title || t("catalog.episode", { number: next.number })
                : t("player.ended")}
            </h2>
            {countdown.running ? (
              <p className="text-sm text-muted-foreground">
                {t("player.countdown", { seconds: countdown.seconds })}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  if (next) void changeEpisode(next);
                  else if (video.current) {
                    setVideoTime(video.current, 0);
                    setEnded(false);
                    void video.current.play().catch(() => undefined);
                  }
                }}
              >
                {t(next ? "player.next" : "player.replay")}
              </Button>
              {countdown.running ? (
                <Button type="button" variant="outline" onClick={countdown.cancel}>
                  {t("player.cancel")}
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={() => void leave()}>
                {t("catalog.details")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-black via-black/85 to-transparent px-4 pt-8 pb-3 transition-opacity motion-reduce:transition-none",
          !show &&
            "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100",
        )}
      >
        {session.source ? <Feedback error={browserError ?? session.error} /> : null}
        {settings ? (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {audioOptions.length > 1 ? (
              <SelectField
                className="w-auto"
                value={audioIndex}
                aria-label={t("account.audio")}
                onValueChange={(value) => {
                  const index = Number(value);
                  if (video.current) selectAudioTrack(video.current, index);
                  setAudioIndex(index);
                }}
              >
                {audioOptions.map(({ value, name }) => (
                  <SelectItem key={value} value={String(value)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectField>
            ) : null}
            {subtitleOptions.length ? (
              <SelectField
                className="w-auto"
                value={subtitleIndex}
                aria-label={t("player.subtitles")}
                onValueChange={(value) => {
                  const index = Number(value);
                  if (video.current)
                    Array.from(video.current.textTracks).forEach((track, i) =>
                      setCaptionMode(track, i === index),
                    );
                  setSubtitleIndex(index);
                  setCaptions(index >= 0);
                }}
              >
                <SelectItem value="-1">{t("account.off")}</SelectItem>
                {subtitleOptions.map(({ value, name }) => (
                  <SelectItem key={value} value={String(value)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectField>
            ) : null}
            <SelectField
              className="w-auto"
              aria-label={t("player.quality")}
              value={session.source?.fileId ?? ""}
              onValueChange={(fileId) => {
                if (fileId) void session.start(target, fileId, Boolean(session.source));
              }}
            >
              <SelectItem value={EMPTY_SELECT_VALUE}>{t("player.quality")}</SelectItem>
              {candidates.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.height ? `${item.height}p` : item.mimeType}
                  {item.codec ? ` · ${item.codec}` : ""}
                </SelectItem>
              ))}
            </SelectField>
          </div>
        ) : null}
        <PlayerProgress video={video} />
        <div className="flex flex-wrap items-center gap-1">
          <div className="min-w-0 flex-1">
            <PlayerControls
              {...controls}
              enabled={Boolean(session.source)}
              series={kind === "episode"}
              pip={Boolean(document.pictureInPictureEnabled)}
              previous={previous ? () => void changeEpisode(previous) : undefined}
              next={next ? () => void changeEpisode(next) : undefined}
              toggleEpisodes={() => setPanel(!panel)}
            />
          </div>
          {hasCaptions ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("player.subtitles")}
              title={t("player.subtitles")}
              aria-pressed={captions}
              onClick={() => {
                const index = captions ? -1 : 0;
                if (video.current)
                  Array.from(video.current.textTracks).forEach((track, i) =>
                    setCaptionMode(track, index === i),
                  );
                setSubtitleIndex(index);
                setCaptions(!captions);
              }}
            >
              <Captions aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("nav.settings")}
            title={t("nav.settings")}
            aria-expanded={settings}
            onClick={() => setSettings(!settings)}
          >
            <Settings aria-hidden="true" />
          </Button>
        </div>
      </div>
      <AnimatePresence>
        {panel && media ? (
          <PlayerEpisodePanel
            current={id}
            seasons={media.seasons}
            progress={media.progress}
            onClose={() => setPanel(false)}
            onSelect={(episode) => void changeEpisode(episode)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
