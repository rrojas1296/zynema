import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import type { MediaCard as Card } from "../types/catalog.types";
import { openMedia } from "../utils/media-navigation";
import { CatalogImage } from "./catalog-image";
import { ProgressBar } from "./progress-bar";
import { useCatalogTranslation } from "../i18n";

export function MediaCard({ media, compact = false }: { media: Card; compact?: boolean }) {
  const { t } = useCatalogTranslation();
  return (
    <View className="gap-2 p-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("details")}: ${media.title}`}
        onPress={() => openMedia(media)}
        className="gap-2"
      >
        <CatalogImage
          uri={media.poster ?? (compact ? media.backdrop : null)}
          label={media.title}
          className={compact ? "rounded-xl" : undefined}
        />
        <View className="gap-0.5">
          <Text numberOfLines={compact ? 1 : 2} className="text-sm font-semibold leading-5">
            {media.title}
          </Text>
          {!compact && (media.year != null || media.rating != null) ? (
            <Text className="text-xs leading-4 text-muted-foreground" numberOfLines={1}>
              {[media.year, media.rating?.toFixed(1)].filter((value) => value != null).join(" · ")}
            </Text>
          ) : null}
          {media.episode ? (
            <Text numberOfLines={1} className="text-xs leading-4 text-muted-foreground">
              {t("episodeNumber", { season: media.episode.season, number: media.episode.number })}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {media.progress != null ? <ProgressBar percent={media.progress * 100} /> : null}
    </View>
  );
}
