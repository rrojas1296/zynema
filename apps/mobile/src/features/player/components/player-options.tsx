import { Check, X } from "lucide-react-native";
import { Modal, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { Text } from "@/components/ui/text";
import { palettes } from "@/constants/design-tokens";
import { usePlayerTranslation } from "../i18n";
import type { PlayerSession, PlayerState } from "../services/player-session";
import type { VideoVersion } from "../types/playback.types";
import { trackKey, versionLabel } from "../utils/playback";

export type PlayerOptionsSection = "tracks" | "speed" | "quality";

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function Option({
  label,
  selected,
  disabled,
  chip,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  chip?: boolean;
  onPress(): void;
}) {
  return (
    <Button
      variant="outline"
      className={
        selected
          ? "justify-between border-emphasis bg-transparent"
          : "justify-between bg-transparent"
      }
      size={chip ? "sm" : undefined}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="shrink text-sm">{label}</Text>
      {selected ? <Check size={16} color={palettes.dark.emphasis} aria-hidden /> : null}
    </Button>
  );
}

export function PlayerOptions({
  section,
  ready,
  leaving,
  state,
  session,
  versions,
  onClose,
  onVersion,
}: {
  section: PlayerOptionsSection;
  ready: boolean;
  leaving: boolean;
  state: PlayerState;
  session: PlayerSession | undefined;
  versions: VideoVersion[];
  onClose(): void;
  onVersion(version: VideoVersion): void;
}) {
  const { t } = usePlayerTranslation();
  const title = t(section === "quality" ? "version" : section);
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={["portrait", "landscape", "landscape-left", "landscape-right"]}
    >
      <SafeAreaView className="flex-1 items-center justify-center bg-black/75 p-3">
        <View className="max-h-full w-full max-w-xl shrink" accessibilityViewIsModal>
          <GradientPanel className="shrink gap-3 p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text accessibilityRole="header" className="flex-1 text-xl font-bold">
                {title}
              </Text>
              <Button variant="ghost" size="icon" accessibilityLabel={t("close")} onPress={onClose}>
                <X size={22} color={palettes.dark.foreground} aria-hidden />
              </Button>
            </View>
            <ScrollView className="shrink" contentContainerClassName="gap-4 pb-2">
              {section === "quality" ? (
                <>
                  <Text className="text-sm text-muted-foreground">{t("directPlay")}</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel={title} className="gap-2">
                    {versions.map((version, index) => (
                      <Option
                        key={version.id}
                        label={`${index + 1}. ${versionLabel(version)}`}
                        selected={state.active?.version.id === version.id}
                        disabled={state.busy || leaving}
                        onPress={() => onVersion(version)}
                      />
                    ))}
                  </View>
                </>
              ) : section === "speed" ? (
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={title}
                  className="flex-row flex-wrap gap-2"
                >
                  {speeds.map((rate) => (
                    <Option
                      key={rate}
                      chip
                      label={`${rate}×`}
                      selected={state.rate === rate}
                      disabled={!ready}
                      onPress={() => {
                        session?.setRate(rate);
                        onClose();
                      }}
                    />
                  ))}
                </View>
              ) : (
                <>
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel={t("audio")}
                    className="gap-2"
                  >
                    <Text accessibilityRole="header" className="font-semibold">
                      {t("audio")}
                    </Text>
                    {state.audio.length ? (
                      state.audio.map((track, index) => (
                        <Option
                          key={`${trackKey(track)}:${index}`}
                          label={track.label || track.language || `${t("audio")} ${index + 1}`}
                          selected={state.audioId === trackKey(track)}
                          disabled={!ready}
                          onPress={() => session?.selectAudio(track)}
                        />
                      ))
                    ) : (
                      <Text className="text-sm text-muted-foreground">{t("noTracks")}</Text>
                    )}
                  </View>
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel={t("subtitles")}
                    className="gap-2"
                  >
                    <Text accessibilityRole="header" className="font-semibold">
                      {t("subtitles")}
                    </Text>
                    {state.subtitles.length ? (
                      <>
                        <Option
                          label={t("off")}
                          selected={state.subtitleId === null}
                          disabled={!ready}
                          onPress={() => session?.selectSubtitle(null)}
                        />
                        {state.subtitles.map((track, index) => (
                          <Option
                            key={`${trackKey(track)}:${index}`}
                            label={
                              track.label || track.language || `${t("subtitles")} ${index + 1}`
                            }
                            selected={state.subtitleId === trackKey(track)}
                            disabled={!ready}
                            onPress={() => session?.selectSubtitle(track)}
                          />
                        ))}
                      </>
                    ) : (
                      <Text className="text-sm text-muted-foreground">{t("noTracks")}</Text>
                    )}
                  </View>
                </>
              )}
            </ScrollView>
          </GradientPanel>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
