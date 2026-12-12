import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, View } from "react-native";
import Slider from "@react-native-community/slider";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Stack, useFocusEffect } from "expo-router";
import { VideoView } from "expo-video";
import {
  ArrowLeft,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  SkipBack,
  SkipForward,
} from "lucide-react-native";
import { PlayerAction as Action } from "./player-action";
import { PlayerFeedback } from "./player-feedback";
import { PlayerOptions } from "./player-options";
import { Text } from "@/components/ui/text";
import { useSettingsStore } from "@/stores/settings-store";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { usePreferredTracks } from "../hooks/use-preferred-tracks";
import { usePlayerTranslation } from "../i18n";
import { usePlaybackQueries } from "../hooks/use-playback-requests";
import { usePlayerSession } from "../hooks/use-player-session";
import { usePlayerOrientation } from "../hooks/use-player-orientation";
import { useAutoplayCountdown } from "../hooks/use-autoplay-countdown";
import type {
  PlaybackTarget,
  PlayerContext,
  PlayerEpisode,
  VideoVersion,
} from "../types/playback.types";
import { failureCode, formatTime, preferredVersion } from "../utils/playback";

function back() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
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
  const { fullscreen, orientationError, setFullscreen } = usePlayerOrientation();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(true);
  const [interaction, setInteraction] = useState(0);
  const [menu, setMenu] = useState<"options" | "episodes" | null>(null);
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
  const episodes =
    series.data?.seasons.flatMap((season) =>
      season.episodes.map((episode) => ({
        ...episode,
        season: season.number,
      })),
    ) ?? [];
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

  function wake() {
    setVisible(true);
    setInteraction((value) => value + 1);
  }
  async function navigateEpisode(episode: PlayerEpisode) {
    if (leaving) return;
    setLeaving(true);
    setMenu(null);
    // Retire the current lease before the next screen authorizes: accounts may allow only one stream.
    await session?.stop();
    if (session?.isDisposed()) return;
    router.replace({
      pathname: "/player/[id]",
      params: {
        id: episode.id,
        kind: "episode",
        mediaId,
        title: series.data?.title ?? title ?? "",
      },
    });
  }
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

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!fullscreen) return false;
        setFullscreen(false);
        return true;
      });
      return () => subscription.remove();
    }, [fullscreen, setFullscreen]),
  );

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
  const position = preview ?? state.position;

  return (
    <View className="flex-1 bg-black">
      <Stack.Screen
        options={{
          headerShown: false,
          statusBarHidden: fullscreen,
          navigationBarHidden: fullscreen,
          contentStyle: { backgroundColor: "#000" },
        }}
      />
      {player ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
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
        <View
          pointerEvents="box-none"
          style={[
            StyleSheet.absoluteFill,
            {
              paddingTop: insets.top,
              paddingLeft: Math.max(12, insets.left),
              paddingRight: Math.max(12, insets.right),
              paddingBottom: Math.max(8, insets.bottom),
            },
          ]}
        >
          <View className="flex-row items-center gap-3 bg-black/65 py-2">
            <Action label={t("back")} onPress={() => void leave()} disabled={leaving}>
              <ArrowLeft size={24} color="white" />
            </Action>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-lg font-semibold text-white">
                {series.data?.title ?? title ?? "Zynema"}
              </Text>
              {current ? (
                <Text numberOfLines={1} className="text-sm text-[#a3a3a3]">
                  {t("seasonEpisode", { season: current.season, episode: current.number })} ·{" "}
                  {current.title}
                </Text>
              ) : null}
            </View>
          </View>
          <View pointerEvents="box-none" className="flex-1 items-center justify-center">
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
                  <Action label={t("version")} onPress={() => setMenu("options")} />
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
              <View className="flex-row items-center gap-2">
                <Action
                  label={t("backTen")}
                  disabled={!ready}
                  onPress={() => {
                    wake();
                    void session?.seek(state.position - 10);
                  }}
                >
                  <RotateCcw size={24} color="white" />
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
                    <Pause size={28} color="white" />
                  ) : (
                    <Play size={28} color="white" />
                  )}
                </Action>
                <Action
                  label={t("forwardTen")}
                  disabled={!ready}
                  onPress={() => {
                    wake();
                    void session?.seek(state.position + 10);
                  }}
                >
                  <RotateCw size={24} color="white" />
                </Action>
              </View>
            )}
          </View>
          <View className="gap-1 bg-black/75 py-2">
            {state.warning ? (
              <Text accessibilityLiveRegion="polite" className="px-2 text-xs text-white">
                {t("progressFailed")}
              </Text>
            ) : null}
            {orientationError ? (
              <Text className="px-2 text-xs text-white">{t("orientationFailed")}</Text>
            ) : null}
            <View className="flex-row items-center gap-2">
              <Slider
                style={{ flex: 1, height: 48 }}
                minimumValue={0}
                maximumValue={state.duration || 1}
                value={Math.min(position, state.duration || 1)}
                disabled={!ready}
                step={0.1}
                minimumTrackTintColor="#7407f0"
                maximumTrackTintColor="#666"
                thumbTintColor="#fafafa"
                accessibilityLabel={t("seek")}
                accessibilityValue={{
                  min: 0,
                  max: state.duration || 1,
                  now: position,
                  text: `${formatTime(position)} / ${formatTime(state.duration)}`,
                }}
                onSlidingStart={() => {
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
              <Text className="text-xs tabular-nums text-white">
                {formatTime(position)} / {formatTime(state.duration)}
              </Text>
            </View>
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
                      onPress={() => {
                        wake();
                        setMenu("episodes");
                      }}
                    />
                  </>
                ) : null}
              </View>
              <View className="flex-row items-center gap-2">
                <Action
                  label={t("settings")}
                  onPress={() => {
                    wake();
                    setMenu("options");
                  }}
                >
                  <Settings2 size={24} color="white" />
                </Action>
                <Action
                  label={t(fullscreen ? "exitFullscreen" : "fullscreen")}
                  onPress={() => {
                    wake();
                    setFullscreen(!fullscreen);
                  }}
                >
                  {fullscreen ? (
                    <Minimize size={24} color="white" />
                  ) : (
                    <Maximize size={24} color="white" />
                  )}
                </Action>
              </View>
            </View>
          </View>
        </View>
      ) : null}
      <PlayerOptions
        menu={menu}
        enabled={Boolean(player)}
        ready={Boolean(ready)}
        leaving={leaving}
        targetId={target.id}
        state={state}
        session={session}
        episodes={episodes}
        versions={candidates}
        onClose={() => {
          setMenu(null);
          wake();
        }}
        onEpisode={navigateEpisode}
        onVersion={selectVersion}
      />
    </View>
  );
}
