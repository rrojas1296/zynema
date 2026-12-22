import { memo, useId, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { AudioLines, Play, X } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { GradientPanel, SurfaceGradient } from "@/components/ui/gradient-surface";
import { palettes } from "@/constants/design-tokens";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { EpisodeThumbnail } from "@/features/shows/components/episode-thumbnail";
import { SeasonPicker } from "@/features/shows/components/season-picker";
import { usePlayerTranslation } from "../i18n";
import type { PlayerEpisode, PlayerSeason } from "../types/playback.types";
import { EpisodeDialogSurface } from "./episode-dialog-surface";

export const PlayerEpisodeDialog = memo(function PlayerEpisodeDialog({
  title,
  seasons,
  targetId,
  disabled,
  onClose,
  onEpisode,
}: {
  title: string;
  seasons: readonly PlayerSeason[];
  targetId: string;
  disabled: boolean;
  onClose: () => void;
  onEpisode: (episode: PlayerEpisode) => void;
}) {
  const { t } = usePlayerTranslation();
  const headingId = useId();
  const { width, height } = useWindowDimensions();
  const docked = width >= 560 && width > height;
  const [selectedId, setSelectedId] = useState<string>();
  const season =
    seasons.find((entry) => entry.id === selectedId) ??
    seasons.find((entry) => entry.episodes.some((episode) => episode.id === targetId)) ??
    seasons[0];
  const currentIndex = season?.episodes.findIndex((episode) => episode.id === targetId) ?? -1;
  return (
    <EpisodeDialogSurface titleId={headingId} onClose={onClose}>
      <SafeAreaView style={StyleSheet.absoluteFill}>
        <Pressable
          accessible={false}
          focusable={false}
          importantForAccessibility="no"
          style={StyleSheet.absoluteFill}
          className="bg-black/65"
          onPress={onClose}
        />
        <View
          pointerEvents="box-none"
          className={cn(
            "flex-1 p-2",
            docked ? "items-end justify-center" : "items-center justify-end",
          )}
        >
          <GradientPanel
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
            className={cn("w-full gap-3 p-3", docked ? "h-full max-w-[480px]" : "h-5/6 max-w-xl")}
          >
            <View className="flex-row items-center gap-3">
              <View className="min-w-0 flex-1 gap-1">
                <Text
                  nativeID={headingId}
                  accessibilityRole="header"
                  className="text-2xl font-bold"
                >
                  {t("episodes")}
                </Text>
                <Text numberOfLines={2} className="text-sm text-muted-foreground">
                  {title}
                </Text>
              </View>
              <Button variant="ghost" size="icon" accessibilityLabel={t("close")} onPress={onClose}>
                <X size={22} color={palettes.dark.foreground} aria-hidden />
              </Button>
            </View>
            <SeasonPicker
              seasons={seasons}
              selected={season?.id}
              onSelect={setSelectedId}
              inPlayer
            />
            {season?.episodes.length ? (
              <View className="min-h-0 flex-1">
                <FlashList
                  key={season.id}
                  data={season.episodes}
                  initialScrollIndex={currentIndex > 0 ? currentIndex : undefined}
                  keyExtractor={(episode) => episode.id}
                  renderItem={({ item }) => {
                    const current = item.id === targetId;
                    const name = item.title || t("episodeTitle", { number: item.number });
                    const number = t("seasonEpisode", {
                      season: season.number,
                      episode: item.number,
                    });
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={[number, name, current ? t("nowPlaying") : null]
                          .filter(Boolean)
                          .join(" · ")}
                        accessibilityState={{ disabled: current || disabled, selected: current }}
                        disabled={current || disabled}
                        onPress={() => onEpisode(item)}
                        className={cn(
                          "mb-2 min-h-12 flex-row items-center gap-3 rounded-xl border p-2 active:opacity-75",
                          current ? "border-emphasis bg-secondary" : "border-border bg-transparent",
                        )}
                      >
                        {current ? <SurfaceGradient selected radius={12} /> : null}
                        <EpisodeThumbnail
                          uri={item.still}
                          title={name}
                          className="w-[32%] max-w-[120px]"
                          inPlayer
                        />
                        <View className="min-w-0 flex-1 gap-0.5">
                          <Text className="text-xs font-semibold tabular-nums text-muted-foreground">
                            {number}
                          </Text>
                          <Text className="text-sm font-semibold">{name}</Text>
                          {current ? (
                            <Text className="text-xs font-medium text-emphasis">
                              {t("nowPlaying")}
                            </Text>
                          ) : null}
                        </View>
                        {current ? (
                          <AudioLines size={18} color={palettes.dark.emphasis} aria-hidden />
                        ) : (
                          <Play size={18} color={palettes.dark.foreground} aria-hidden />
                        )}
                      </Pressable>
                    );
                  }}
                />
              </View>
            ) : (
              <Text className="px-2 py-3 text-sm text-muted-foreground">
                {t("noSeasonEpisodes")}
              </Text>
            )}
          </GradientPanel>
        </View>
      </SafeAreaView>
    </EpisodeDialogSurface>
  );
});
