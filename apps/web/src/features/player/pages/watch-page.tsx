import { ArrowLeft, Captions, Gauge, Languages, Play } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [ended, setEnded] = useState(false);
  const [browserError, setBrowserError] = useState<unknown>(null);
  const [hasCaptions, setHasCaptions] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [audioOptions, setAudioOptions] = useState<{ value: number; name: string }[]>([]);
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
  const show =
    controls.paused ||
    controls.visible ||
    panel ||
    speedMenuOpen ||
    audioMenuOpen ||
    ended ||
    !session.source;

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
      onPointerDown={controls.wake}
      onFocusCapture={controls.wake}
      onKeyDownCapture={controls.wake}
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
          element.playbackRate = playbackRate;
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
          setSubtitleIndex(Math.max(0, selected));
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
        onRateChange={(event) => setPlaybackRate(event.currentTarget.playbackRate)}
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
          !show && "pointer-events-none opacity-0",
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
            {versions.isPending ||
            detail.isPending ||
            preferences.isPending ||
            session.isPending ? (
              <LoadingState className="min-h-0" />
            ) : (
              <Button
                type="button"
                disabled={Boolean(kind === "episode" && !current)}
                onClick={start}
              >
                <Play aria-hidden="true" />
                {t("player.play")}
              </Button>
            )}
          </div>
        </div>
      ) : null}
      {buffering && session.source && !ended ? (
        <LoadingState className="pointer-events-none absolute inset-0 min-h-0" />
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
          !show && "pointer-events-none opacity-0",
        )}
      >
        {session.source ? <Feedback error={browserError ?? session.error} /> : null}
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
          {audioOptions.length > 1 ? (
            <DropdownMenu open={audioMenuOpen} onOpenChange={setAudioMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("account.audio")}
                  title={t("account.audio")}
                >
                  <Languages aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" sideOffset={8} collisionPadding={8}>
                <DropdownMenuLabel>{t("account.audio")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={String(audioIndex)}
                  onValueChange={(value) => {
                    const index = Number(value);
                    if (video.current) selectAudioTrack(video.current, index);
                    setAudioIndex(index);
                  }}
                >
                  {audioOptions.map(({ value, name }) => (
                    <DropdownMenuRadioItem key={value} value={String(value)}>
                      {name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {hasCaptions ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t(captions ? "player.disableSubtitles" : "player.enableSubtitles")}
              title={t(captions ? "player.disableSubtitles" : "player.enableSubtitles")}
              aria-pressed={captions}
              className={cn(captions && "bg-white/20 text-white")}
              onClick={() => {
                const index = captions ? -1 : subtitleIndex;
                if (video.current)
                  Array.from(video.current.textTracks).forEach((track, i) =>
                    setCaptionMode(track, index === i),
                  );
                setCaptions(!captions);
              }}
            >
              <Captions aria-hidden="true" />
            </Button>
          ) : null}
          <DropdownMenu open={speedMenuOpen} onOpenChange={setSpeedMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!session.source}
                aria-label={`${t("player.playbackSpeed")}: ${playbackRate}×`}
                title={`${t("player.playbackSpeed")}: ${playbackRate}×`}
                className={cn(playbackRate !== 1 && "bg-white/20 text-white")}
              >
                <Gauge aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" sideOffset={8} collisionPadding={8}>
              <DropdownMenuLabel>{t("player.playbackSpeed")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={String(playbackRate)}
                onValueChange={(value) => {
                  const rate = Number(value);
                  if (video.current) {
                    video.current.defaultPlaybackRate = rate;
                    video.current.playbackRate = rate;
                  }
                  setPlaybackRate(rate);
                }}
              >
                {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
                  <DropdownMenuRadioItem key={rate} value={String(rate)}>
                    {rate === 1 ? t("player.normalSpeed") : `${rate}×`}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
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
