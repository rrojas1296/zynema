import { Modal, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { Text } from "@/components/ui/text";
import { PlayerAction } from "./player-action";
import { usePlayerTranslation } from "../i18n";
import type { PlayerSession, PlayerState } from "../services/player-session";
import type { PlayerEpisode, VideoVersion } from "../types/playback.types";
import { trackKey, versionLabel } from "../utils/playback";

interface Props {
  menu: "options" | "episodes" | null;
  enabled: boolean;
  ready: boolean;
  leaving: boolean;
  targetId: string;
  state: PlayerState;
  session: PlayerSession | undefined;
  episodes: (PlayerEpisode & { season: number })[];
  versions: VideoVersion[];
  onClose(): void;
  onEpisode(episode: PlayerEpisode): void;
  onVersion(version: VideoVersion): void;
}

export function PlayerOptions({
  menu,
  enabled,
  ready,
  leaving,
  targetId,
  state,
  session,
  episodes,
  versions,
  onClose,
  onEpisode,
  onVersion,
}: Props) {
  const { t } = usePlayerTranslation();
  return (
    <Modal
      visible={menu !== null && enabled}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={["portrait", "landscape", "landscape-left", "landscape-right"]}
    >
      <SafeAreaView className="flex-1 items-center justify-center bg-black/75 p-3">
        <View
          className="h-4/5 w-full max-w-xl gap-3 rounded-xl bg-[#141414] p-4"
          accessibilityViewIsModal
        >
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-lg font-semibold text-white">
              {t(menu === "episodes" ? "episodes" : "settings")}
            </Text>
            <PlayerAction label={t("close")} onPress={onClose}>
              ×
            </PlayerAction>
          </View>
          {menu === "episodes" ? (
            <FlashList
              data={episodes}
              keyExtractor={(episode) => episode.id}
              renderItem={({ item }) => (
                <View className="pb-2">
                  <PlayerAction
                    selected={item.id === targetId}
                    disabled={item.id === targetId || state.busy || leaving}
                    label={`${t("seasonEpisode", { season: item.season, episode: item.number })} · ${item.title}`}
                    onPress={() => onEpisode(item)}
                  />
                </View>
              )}
            />
          ) : (
            <ScrollView contentContainerClassName="gap-2 pb-4">
              <Text className="text-sm text-[#a3a3a3]">{t("directPlay")}</Text>
              <Text className="mt-3 text-base font-semibold text-white">{t("version")}</Text>
              {versions.map((version, index) => (
                <PlayerAction
                  key={version.id}
                  label={`${index + 1}. ${versionLabel(version)}`}
                  selected={state.active?.version.id === version.id}
                  disabled={state.busy || leaving}
                  onPress={() => onVersion(version)}
                />
              ))}
              <Text className="mt-3 text-base font-semibold text-white">{t("speed")}</Text>
              <View className="flex-row flex-wrap gap-2">
                {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
                  <PlayerAction
                    key={rate}
                    label={`${rate}×`}
                    selected={state.rate === rate}
                    disabled={!ready}
                    onPress={() => session?.setRate(rate)}
                  />
                ))}
              </View>
              {Platform.OS !== "web" ? (
                <>
                  <Text className="mt-3 text-base font-semibold text-white">{t("audio")}</Text>
                  {state.audio.length ? (
                    state.audio.map((track, index) => (
                      <PlayerAction
                        key={`${trackKey(track)}:${index}`}
                        label={track.label || track.language || `${t("audio")} ${index + 1}`}
                        selected={state.audioId === trackKey(track)}
                        disabled={!ready}
                        onPress={() => session?.selectAudio(track)}
                      />
                    ))
                  ) : (
                    <Text className="text-sm text-[#a3a3a3]">{t("noTracks")}</Text>
                  )}
                  <Text className="mt-3 text-base font-semibold text-white">{t("subtitles")}</Text>
                  {state.subtitles.length ? (
                    <>
                      <PlayerAction
                        label={t("off")}
                        selected={state.subtitleId === null}
                        disabled={!ready}
                        onPress={() => session?.selectSubtitle(null)}
                      />
                      {state.subtitles.map((track, index) => (
                        <PlayerAction
                          key={`${trackKey(track)}:${index}`}
                          label={track.label || track.language || `${t("subtitles")} ${index + 1}`}
                          selected={state.subtitleId === trackKey(track)}
                          disabled={!ready}
                          onPress={() => session?.selectSubtitle(track)}
                        />
                      ))}
                    </>
                  ) : (
                    <Text className="text-sm text-[#a3a3a3]">{t("noTracks")}</Text>
                  )}
                </>
              ) : null}
            </ScrollView>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
