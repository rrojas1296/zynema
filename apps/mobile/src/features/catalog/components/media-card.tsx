import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import type { MediaCard as Card } from "../types/catalog.types";
import { openMedia, playMedia } from "../utils/media-navigation";
import { CatalogImage } from "./catalog-image";
import { ProgressBar } from "./progress-bar";
import { useCatalogTranslation } from "../i18n";
import { Button } from "@/components/ui/button";

export function MediaCard({ media, resume = false }: { media: Card; resume?: boolean }) {
  const { t } = useCatalogTranslation();
  const canPlay = resume && (media.type === "MOVIE" || media.episode);
  return (
    <View className="gap-2 p-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("details")}: ${media.title}`}
        onPress={() => openMedia(media)}
        className="gap-2"
      >
        <CatalogImage uri={media.poster} label={media.title} />
        <Text numberOfLines={2} className="h-10 text-sm font-semibold">
          {media.title}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {[media.year, media.rating?.toFixed(1)].filter((value) => value != null).join(" · ")}
        </Text>
        {media.episode ? (
          <Text numberOfLines={1} className="text-xs text-muted-foreground">
            {t("episodeNumber", { season: media.episode.season, number: media.episode.number })}
          </Text>
        ) : null}
      </Pressable>
      {media.progress != null ? <ProgressBar percent={media.progress * 100} /> : null}
      {canPlay ? (
        <Button
          variant="secondary"
          accessibilityLabel={`${t("resume")}: ${media.title}`}
          onPress={() =>
            playMedia(
              media.episode ? "episode" : "movie",
              media.episode?.id ?? media.id,
              media.id,
              media.title,
            )
          }
        >
          <Text>{t("resume")}</Text>
        </Button>
      ) : null}
    </View>
  );
}
