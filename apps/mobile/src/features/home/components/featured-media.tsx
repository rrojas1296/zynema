import { View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { MediaActions } from "@/features/catalog/components/media-actions";
import { MediaHeroHeading } from "@/features/catalog/components/media-hero-heading";
import { useMedia } from "@/features/catalog/hooks/use-media";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { openMedia } from "@/features/catalog/utils/media-navigation";
import { useTheme } from "@/hooks/use-theme";

export function FeaturedMedia({ media, label }: { media: MediaCard; label?: string }) {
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
    <View className="gap-3" pointerEvents="box-none">
      <View className="gap-1.5" pointerEvents="none">
        <MediaHeroHeading media={media} label={label ?? t("featured")} />
        {media.overview ? (
          <Text numberOfLines={1} className="text-sm leading-5 text-muted-foreground">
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
