import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { VideoView } from "expo-video";
import {
  ArrowLeft,
  Captions,
  Gauge,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from "lucide-react-native";
import { PlayerAction as Action } from "./player-action";
import { PlayerFeedback } from "./player-feedback";
import { PlayerEpisodeDialog } from "./player-episode-dialog";
import { PlayerOptions, type PlayerOptionsSection } from "./player-options";
import { PlayerTimeline } from "./player-timeline";
import { Text } from "@/components/ui/text";
import { mobileGradients } from "@/constants/design-tokens";
import { useSettingsStore } from "@/stores/settings-store";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { usePreferredTracks } from "../hooks/use-preferred-tracks";
import { usePlayerTranslation } from "../i18n";
import { usePlaybackQueries } from "../hooks/use-playback-requests";
import { usePlayerSession } from "../hooks/use-player-session";
import { useAutoplayCountdown } from "../hooks/use-autoplay-countdown";
import type {
  PlaybackTarget,
  PlayerContext,
  PlayerEpisode,
  PlayerSeason,
  VideoVersion,
} from "../types/playback.types";
import { failureCode, preferredVersion } from "../utils/playback";

const noSeasons: PlayerSeason[] = [];
const styles = StyleSheet.create({
  video: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
});

function back() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

function SkipIcon({ forward = false }: { forward?: boolean }) {
  const Arrow = forward ? RotateCw : RotateCcw;
  return (
    <View pointerEvents="none" aria-hidden className="items-center justify-center">
      <Arrow size={36} color="white" />
      <Text allowFontScaling={false} className="absolute text-[11px] font-bold text-white">
        {forward ? "+10" : "−10"}
      </Text>
    </View>
  );
}

export function PlayerContent({
  context,
  target,
  mediaId,
  title,
}: {
  context: PlayerContext;
  target: PlaybackTarget;
  mediaId: string;
  title?: string;
}) {
  const { t } = usePlayerTranslation();
  const language = useSettingsStore((state) => state.language);
  const preferences = usePreferences();
  const locale = preferences.data?.metadataLocale ?? language;
  const autoplay = useSettingsStore((state) => state.autoplay);
  const { versions, series } = usePlaybackQueries(context, target, mediaId, locale);
  const { player, session, state } = usePlayerSession(context);
  usePreferredTracks(session, state, preferences.data);
  const insets = useSafeAreaInsets();
  // Keep the central controls at the screen midpoint even when only one side has a cutout.
  const centerGutter = Math.max(24, insets.left, insets.right);
  const [visible, setVisible] = useState(true);
  const [interaction, setInteraction] = useState(0);
  const [menu, setMenu] = useState<PlayerOptionsSection | "episodes" | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setLeaving(false);
      return () => {
        setMenu(null);
        setPreview(null);
        setScrubbing(false);
        setVisible(true);
      };
    }, []),
  );
  const automaticAttempt = useRef<{ session: typeof session; key: string } | null>(null);
  const seasons = series.data?.seasons ?? noSeasons;
  const episodes = useMemo(
    () =>
      seasons.flatMap((season) =>
        season.episodes.map((episode) => ({ ...episode, season: season.number })),
      ),
    [seasons],
  );
  const seriesTitle = series.data?.title ?? title ?? "Zynema";
  const index = episodes.findIndex((episode) => episode.id === target.id);
  const current = episodes[index];
  const previous = index > 0 ? episodes[index - 1] : undefined;
  const next = index >= 0 ? episodes[index + 1] : undefined;
  const episodeReady = target.kind === "movie" || Boolean(current);
  const candidates = useMemo(() => versions.data ?? [], [versions.data]);
  const attemptKey = `${target.kind}:${target.id}`;
  const currentSource =
    state.active?.target.id === target.id && state.active.target.kind === target.kind;
  const ready = currentSource && state.ready && !state.busy && !state.error && !leaving;

  const wake = useCallback(() => {
    setVisible(true);
    setInteraction((value) => value + 1);
  }, []);
  const closeMenu = useCallback(() => {
    setMenu(null);
    wake();
  }, [wake]);
  const navigateEpisode = useCallback(
    async (episode: PlayerEpisode) => {
      if (leaving) return;
      setLeaving(true);
      setMenu(null);
      // Retire the current lease before the next screen authorizes: accounts may allow only one stream.
      await session?.stop();
      if (session?.isDisposed()) return;
      router.replace({
        pathname: "/player/[id]",
        params: { id: episode.id, kind: "episode", mediaId, title: seriesTitle },
      });
    },
    [leaving, mediaId, seriesTitle, session],
  );
  const countdown = useAutoplayCountdown(
    state.ended && Boolean(currentSource),
    autoplay && Boolean(next) && !state.error && !leaving,
    `${attemptKey}:${state.endSequence}`,
    () => {
      if (next) navigateEpisode(next);
    },
  );

  useEffect(() => {
    if (
      !session ||
      state.busy ||
      session.isBusy() ||
      !episodeReady ||
      !versions.isSuccess ||
      preferences.isPending ||
      leaving
    )
      return;
    if (
      automaticAttempt.current?.session === session &&
      automaticAttempt.current.key === attemptKey
    )
      return;
    automaticAttempt.current = { session, key: attemptKey };
    const initialVersion = preferredVersion(candidates, preferences.data?.quality ?? "auto");
    if (initialVersion) void session.start(target, initialVersion);
  }, [
    session,
    state.busy,
    episodeReady,
    versions.isSuccess,
    preferences.isPending,
    preferences.data?.quality,
    leaving,
    attemptKey,
    candidates,
    target,
  ]);

  useEffect(() => {
    if (!visible || !state.playing || state.ended || state.error || state.busy || menu || scrubbing)
      return;
    const timer = setTimeout(() => setVisible(false), 4_000);
    return () => clearTimeout(timer);
  }, [visible, state.playing, state.ended, state.error, state.busy, menu, scrubbing, interaction]);

  function openOptions(section: PlayerOptionsSection) {
    wake();
    setMenu(section);
  }

  async function leave() {
    if (leaving) return;
    setLeaving(true);
    countdown.cancel();
    await session?.stop();
    // A native back/gesture may already have removed this screen during network cleanup.
    if (!session?.isDisposed()) back();
  }
  async function retry() {
    wake();
    if (versions.isError) {
      await versions.refetch();
      automaticAttempt.current = null;
      return;
    }
    if (series.isError) {
      await series.refetch();
      automaticAttempt.current = null;
      return;
    }
    const version = state.active?.target.id === target.id ? state.active.version : candidates[0];
    if (version) await session?.start(target, version, Boolean(currentSource), true);
  }
  function selectVersion(version: VideoVersion) {
    setMenu(null);
    wake();
    void session?.start(target, version, Boolean(currentSource));
  }
  const error = state.error ?? versions.error ?? (target.kind === "episode" ? series.error : null);
  const code = failureCode(error);
  const errorKey =
    code === "STREAM_LIMIT"
      ? "streamLimit"
      : code === "PLAYBACK_EXPIRED"
        ? "expired"
        : code === "FILE_CHANGED"
          ? "changed"
          : code === "FORBIDDEN" || code === "UNAUTHORIZED"
            ? "forbidden"
            : "failed";
  const unavailable =
    versions.isSuccess && !candidates.length
      ? t("noVersions")
      : target.kind === "episode" && series.isSuccess && !current
        ? t("missingEpisode")
        : null;
  const loading =
    versions.isPending ||
    (target.kind === "episode" && series.isPending) ||
    (state.busy && !state.ready) ||
    !session;
  const show =
    visible || !state.playing || state.ended || Boolean(error) || Boolean(menu) || loading;
  const skipPreview = currentSource ? state.skipPreview : null;
  const position = preview ?? skipPreview?.position ?? state.position;

  return (
    <View className="flex-1 bg-black">
      {player ? (
        <VideoView
          player={player}
          style={styles.video}
          contentFit="contain"
          nativeControls={false}
          fullscreenOptions={{ enable: false }}
          playsInline
          crossOrigin="anonymous"
          accessibilityLabel={title ?? series.data?.title ?? "Zynema"}
        />
      ) : null}
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel={t("settings")}
        onPress={() => {
          if (show) setVisible(false);
          else wake();
        }}
      />
      {state.buffering && !error ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center gap-3">
          <ActivityIndicator size="large" color="#fafafa" />
          <Text className="text-base text-white">{t("buffering")}</Text>
        </View>
      ) : null}
      {show ? (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {/* The bars span the screen; their controls use a fixed horizontal gutter. */}
          <View
            className="flex-row items-center gap-3 px-4 pb-2"
            style={{ paddingTop: insets.top + 8 }}
          >
            <LinearGradient
              colors={mobileGradients.playerTop}
              locations={[0, 0.66, 1]}
              className="absolute -bottom-8 left-0 right-0 top-0"
              pointerEvents="none"
            />
            <Action label={t("back")} onPress={() => void leave()} disabled={leaving}>
              <ArrowLeft size={24} color="white" />
            </Action>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-lg font-semibold text-white">
                {seriesTitle}
              </Text>
              {current ? (
                <Text numberOfLines={1} className="text-sm text-[#a3a3a3]">
                  {t("seasonEpisode", { season: current.season, episode: current.number })} ·{" "}
                  {current.title}
                </Text>
              ) : null}
            </View>
          </View>
          <View
            pointerEvents="box-none"
            className="flex-1 items-center justify-center"
            style={{ paddingHorizontal: centerGutter }}
          >
            {error || unavailable ? (
              <View className="max-w-lg items-center gap-3 rounded-xl bg-[#0b0b0b]/90 p-4">
                <PlayerFeedback title={unavailable ?? t(errorKey)} />
                {error ? (
                  <Action
                    label={t("retry")}
                    disabled={loading || leaving}
                    onPress={() => void retry()}
                  />
                ) : null}
                {candidates.length > 1 ? (
                  <Action label={t("version")} onPress={() => openOptions("quality")} />
                ) : null}
              </View>
            ) : state.ended ? (
              <View className="max-w-lg items-center gap-3 rounded-xl bg-[#0b0b0b]/90 p-4">
                <Text className="text-lg font-semibold text-white">{t("ended")}</Text>
                {countdown.seconds !== null ? (
                  <>
                    <Text className="text-base text-white">
                      {t("countdown", { seconds: countdown.seconds })}
                    </Text>
                    <Action label={t("cancel")} onPress={countdown.cancel} />
                  </>
                ) : null}
                <View className="flex-row items-center gap-2">
                  <Action
                    label={t("replay")}
                    onPress={() => {
                      countdown.cancel();
                      void session?.toggle();
                    }}
                  />
                  {next ? (
                    <Action
                      label={t("next")}
                      onPress={() => navigateEpisode(next)}
                      disabled={state.busy}
                    />
                  ) : null}
                </View>
              </View>
            ) : !currentSource || loading ? (
              <View className="max-w-lg items-center gap-3 rounded-xl bg-[#0b0b0b]/90 p-4">
                <PlayerFeedback title={t("loading")} loading />
              </View>
            ) : (
              <View className="flex-row items-center justify-center gap-2">
                <Action
                  label={t("backTen")}
                  disabled={!ready || scrubbing}
                  onPress={() => {
                    wake();
                    session?.skipBy(-10);
                  }}
                >
                  <SkipIcon />
                </Action>
                <Action
                  label={t(state.playing ? "pause" : "play")}
                  disabled={!ready}
                  onPress={() => {
                    wake();
                    void session?.toggle();
                  }}
                >
                  {state.playing ? (
                    <Pause size={34} color="white" />
                  ) : (
                    <Play size={34} color="white" />
                  )}
                </Action>
                <Action
                  label={t("forwardTen")}
                  disabled={!ready || scrubbing}
                  onPress={() => {
                    wake();
                    session?.skipBy(10);
                  }}
                >
                  <SkipIcon forward />
                </Action>
                {skipPreview ? (
                  <View
                    pointerEvents="none"
                    className="absolute top-full rounded bg-black/75 px-2 py-1"
                  >
                    <Text className="text-sm font-semibold tabular-nums text-white">
                      {skipPreview.delta > 0 ? "+" : "−"}
                      {Math.max(1, Math.round(Math.abs(skipPreview.delta)))} s
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>
          <View className="gap-1 px-4 pt-2">
            <LinearGradient
              colors={mobileGradients.playerBottom}
              locations={[0, 0.35, 1]}
              className="absolute -top-8 bottom-0 left-0 right-0"
              pointerEvents="none"
            />
            {state.warning ? (
              <Text accessibilityLiveRegion="polite" className="px-2 text-xs text-white">
                {t("progressFailed")}
              </Text>
            ) : null}
            <PlayerTimeline
              label={t("seek")}
              position={position}
              playbackPosition={state.position}
              duration={currentSource ? state.duration : 0}
              buffered={currentSource ? state.buffered : 0}
              disabled={!ready}
              onSlidingStart={(value) => {
                session?.cancelSkip();
                setPreview(value);
                setScrubbing(true);
                wake();
              }}
              onValueChange={(value) => setPreview(value)}
              onSlidingComplete={(value) => {
                setScrubbing(false);
                setPreview(null);
                wake();
                void session?.seek(value);
              }}
            />
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                {target.kind === "episode" ? (
                  <>
                    <Action
                      label={t("previous")}
                      disabled={!previous || state.busy || leaving}
                      onPress={() => {
                        if (previous) navigateEpisode(previous);
                      }}
                    >
                      <SkipBack size={24} color="white" />
                    </Action>
                    <Action
                      label={t("next")}
                      disabled={!next || state.busy || leaving}
                      onPress={() => {
                        if (next) navigateEpisode(next);
                      }}
                    >
                      <SkipForward size={24} color="white" />
                    </Action>
                    <Action
                      label={t("episodes")}
                      disabled={!seasons.length || leaving}
                      onPress={() => {
                        wake();
                        setMenu("episodes");
                      }}
                    />
                  </>
                ) : null}
              </View>
              <View
                role="group"
                accessibilityLabel={t("settings")}
                className="max-w-full flex-row flex-wrap items-center gap-2"
              >
                {Platform.OS !== "web" ? (
                  <Action
                    label={t("tracks")}
                    disabled={!ready}
                    onPress={() => openOptions("tracks")}
                  >
                    <Captions size={18} color="white" aria-hidden />
                    <Text className="shrink text-sm text-white">{t("tracks")}</Text>
                  </Action>
                ) : null}
                <Action
                  label={`${t("speed")}: ${state.rate}×`}
                  disabled={!ready}
                  onPress={() => openOptions("speed")}
                >
                  <Gauge size={18} color="white" aria-hidden />
                  <Text className="text-sm text-white">{state.rate}×</Text>
                </Action>
                {candidates.length > 1 ? (
                  <Action
                    label={t("quality")}
                    disabled={state.busy || leaving}
                    onPress={() => openOptions("quality")}
                  >
                    <Monitor size={18} color="white" aria-hidden />
                    <Text className="shrink text-sm text-white">{t("quality")}</Text>
                  </Action>
                ) : null}
              </View>
            </View>
          </View>
        </View>
      ) : null}
      {menu === "episodes" && player ? (
        <PlayerEpisodeDialog
          title={seriesTitle}
          seasons={seasons}
          targetId={target.id}
          disabled={state.busy || leaving}
          onClose={closeMenu}
          onEpisode={navigateEpisode}
        />
      ) : null}
      {menu && menu !== "episodes" && player ? (
        <PlayerOptions
          section={menu}
          ready={Boolean(ready)}
          leaving={leaving}
          state={state}
          session={session}
          versions={candidates}
          onClose={closeMenu}
          onVersion={selectVersion}
        />
      ) : null}
    </View>
  );
}
