import { Link } from "expo-router";
import { Star } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { useCatalogTranslation } from "../i18n";
import type { MediaCard } from "../types/catalog.types";
import { mediaDetailsHref } from "../utils/media-navigation";
import { CatalogImage } from "./catalog-image";
import { normalizeProgress, ProgressBar } from "./progress-bar";

export function CatalogPosterCard({ media, fontScale }: { media: MediaCard; fontScale: number }) {
  const { t } = useCatalogTranslation();
  const progress = media.progress == null ? null : normalizeProgress(media.progress * 100);
  const episode = media.episode
    ? t("episodeNumber", { season: media.episode.season, number: media.episode.number })
    : null;
  const metadata = [media.year, episode].filter((value) => value != null).join(" · ");
  const rating = media.rating?.toFixed(1);
  return (
    <View className="px-1.5 pb-4">
      <Link href={mediaDetailsHref(media)} asChild>
        <Pressable
          accessibilityLabel={[
            `${t("details")}: ${media.title}`,
            metadata,
            rating != null ? t("ratingValue", { value: rating }) : null,
            progress != null ? t("progress", { percent: progress }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          className="gap-2 active:opacity-80"
        >
          <View aria-hidden importantForAccessibility="no-hide-descendants">
            <CatalogImage
              uri={media.poster ?? media.backdrop}
              label={media.title}
              className="rounded-2xl border border-border bg-card"
            />
            {rating != null ? (
              <View className="absolute right-2 top-2 flex-row items-center gap-1 rounded-full bg-black/85 px-2 py-1">
                <Star size={11} color="#fbbf24" fill="#fbbf24" aria-hidden />
                <Text className="text-xs font-semibold text-white tabular-nums">{rating}</Text>
              </View>
            ) : null}
            {progress != null ? (
              <View className="absolute inset-x-2 bottom-2">
                <ProgressBar percent={progress} />
              </View>
            ) : null}
          </View>
          <View className="gap-0.5 px-0.5">
            <Text
              numberOfLines={2}
              className="text-sm font-semibold leading-5"
              style={{ minHeight: 40 * fontScale }}
            >
              {media.title}
            </Text>
            {metadata ? <Text className="text-xs text-muted-foreground">{metadata}</Text> : null}
          </View>
        </Pressable>
      </Link>
    </View>
  );
}
