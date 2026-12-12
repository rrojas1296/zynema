import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import { RotateCcw, Star } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { MediaActions } from "@/features/catalog/components/media-actions";
import { useMedia } from "@/features/catalog/hooks/use-media";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { openMedia } from "@/features/catalog/utils/media-navigation";
import { useTheme } from "@/hooks/use-theme";

export function FeaturedArtwork({ media, width }: { media: MediaCard; width: number }) {
  const { colors } = useTheme();
  const aspectRatio = width >= 520 ? 2.2 : 1.55;
  const fadeEnd = 1 - (32 * aspectRatio) / width;
  return (
    <View aria-hidden style={{ width }}>
      <CatalogImage
        uri={media.backdrop ?? media.poster}
        label={media.title}
        aspectRatio={aspectRatio}
      />
      <LinearGradient
        colors={["#09090bd9", "#09090b30", `${colors.card}00`, colors.card, colors.card]}
        locations={[0, 0.18, 0.32, Math.max(0.45, fadeEnd), 1]}
        className="absolute inset-0"
        pointerEvents="none"
      />
    </View>
  );
}

export function FeaturedMedia({ media }: { media: MediaCard }) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const details = useMedia(media.type, media.id);
  const detailsButton = (
    <Button
      variant="outline"
      className="grow rounded-full bg-transparent px-3"
      accessibilityLabel={`${t("details")}: ${media.title}`}
      onPress={() => openMedia(media)}
    >
      <Text className="text-sm">{t("details")}</Text>
    </Button>
  );
  return (
    <View className="-mt-8 gap-4 px-4 pb-4">
      <View className="gap-2">
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <Text className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-semibold">
            {t(media.type === "MOVIE" ? "movies" : "shows")}
          </Text>
          {media.year != null ? (
            <Text className="text-xs font-medium text-muted-foreground">{media.year}</Text>
          ) : null}
          {media.rating != null ? (
            <View className="flex-row items-center gap-1">
              <Star size={13} color={colors.warning} fill={colors.warning} aria-hidden />
              <Text className="text-xs font-medium text-muted-foreground">
                {media.rating.toFixed(1)}
              </Text>
            </View>
          ) : null}
        </View>
        <Text accessibilityRole="header" className="text-[26px] font-bold leading-8 tracking-tight">
          {media.title}
        </Text>
        {media.overview ? (
          <Text numberOfLines={2} className="text-sm leading-5 text-muted-foreground">
            {media.overview}
          </Text>
        ) : null}
      </View>
      {details.data ? (
        <MediaActions detail={details.data} compact>
          {detailsButton}
        </MediaActions>
      ) : (
        <View className="flex-row items-center gap-2">
          {detailsButton}
          {details.isError ? (
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel={t("retry")}
              onPress={() => void details.refetch()}
            >
              <RotateCcw size={18} color={colors.foreground} aria-hidden />
            </Button>
          ) : null}
        </View>
      )}
    </View>
  );
}
