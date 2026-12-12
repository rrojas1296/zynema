import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { openMedia } from "@/features/catalog/utils/media-navigation";
import { useMedia } from "@/features/catalog/hooks/use-media";
import { MediaActions } from "@/features/catalog/components/media-actions";

export function FeaturedMedia({ media }: { media: MediaCard }) {
  const { t } = useCatalogTranslation();
  const details = useMedia(media.type, media.id);
  return (
    <View className="gap-4 p-4">
      <CatalogImage uri={media.backdrop ?? media.poster} label={media.title} aspectRatio={16 / 9} />
      <Text accessibilityRole="header" className="text-3xl font-bold">
        {media.title}
      </Text>
      <Text className="text-muted-foreground">
        {[media.year, media.rating?.toFixed(1)].filter((value) => value != null).join(" · ")}
      </Text>
      <Text numberOfLines={4} className="leading-6 text-muted-foreground">
        {media.overview || t("noOverview")}
      </Text>
      <View className="flex-row flex-wrap gap-3">
        {details.data ? <MediaActions detail={details.data} /> : null}
        {details.isPending ? <Text className="text-muted-foreground">{t("loading")}</Text> : null}
        {details.isError ? (
          <Button
            variant="outline"
            onPress={() => {
              void details.refetch();
            }}
          >
            <Text>{t("retry")}</Text>
          </Button>
        ) : null}
        <Button variant="secondary" onPress={() => openMedia(media)}>
          <Text>{t("details")}</Text>
        </Button>
      </View>
    </View>
  );
}
