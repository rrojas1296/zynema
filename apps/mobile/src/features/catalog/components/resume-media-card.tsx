import { Info, Play } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { useTheme } from "@/hooks/use-theme";
import { useCatalogTranslation } from "../i18n";
import type { MediaCard } from "../types/catalog.types";
import { openMedia, playMedia } from "../utils/media-navigation";
import { CatalogImage } from "./catalog-image";
import { ProgressBar } from "./progress-bar";

export function ResumeMediaCard({ media }: { media: MediaCard }) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const episode = media.episode;
  const canPlay = media.type === "MOVIE" || !!episode;
  const detailsLabel = `${t("details")}: ${media.title}`;
  return (
    <GradientPanel radius={16} className="gap-2 p-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={canPlay ? `${t("resumePlayback")}: ${media.title}` : detailsLabel}
        onPress={() => {
          if (canPlay)
            playMedia(
              episode ? "episode" : "movie",
              episode?.id ?? media.id,
              media.id,
              media.title,
            );
          else openMedia(media);
        }}
        className="overflow-hidden rounded-xl active:opacity-80"
      >
        <CatalogImage
          uri={episode?.still ?? media.backdrop ?? media.poster}
          label={media.title}
          aspectRatio={16 / 9}
        />
        {canPlay ? (
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <View className="h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/65">
              <Play size={17} color="#fff" fill="#fff" aria-hidden />
            </View>
          </View>
        ) : null}
      </Pressable>
      {media.progress != null ? <ProgressBar percent={media.progress * 100} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={detailsLabel}
        onPress={() => openMedia(media)}
        className="min-h-12 flex-row items-center justify-between gap-2 px-1 active:opacity-75"
      >
        <View className="flex-1 gap-0.5">
          <Text numberOfLines={1} className="text-sm font-bold">
            {media.title}
          </Text>
          {episode ? (
            <Text className="text-xs text-muted-foreground">
              {t("episodeNumber", { season: episode.season, number: episode.number })}
            </Text>
          ) : null}
        </View>
        <Info size={17} color={colors.muted} aria-hidden />
      </Pressable>
    </GradientPanel>
  );
}
