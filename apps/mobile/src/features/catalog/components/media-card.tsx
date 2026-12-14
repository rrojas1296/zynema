import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import type { MediaCard as Card } from "../types/catalog.types";
import { openMedia } from "../utils/media-navigation";
import { cn } from "@/lib/utils";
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
        <Text
          numberOfLines={compact ? 1 : 2}
          className={cn("text-sm font-semibold", !compact && "h-10")}
        >
          {media.title}
        </Text>
        {!compact ? (
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {[media.year, media.rating?.toFixed(1)].filter((value) => value != null).join(" · ")}
          </Text>
        ) : null}
        {media.episode ? (
          <Text numberOfLines={1} className="text-xs text-muted-foreground">
            {t("episodeNumber", { season: media.episode.season, number: media.episode.number })}
          </Text>
        ) : null}
      </Pressable>
      {media.progress != null ? <ProgressBar percent={media.progress * 100} /> : null}
    </View>
  );
}
