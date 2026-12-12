import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import type { Details } from "../types/catalog.types";
import { useSetFavorite } from "../hooks/use-set-favorite";
import { useCatalogTranslation } from "../i18n";
import { playbackTarget } from "../utils/playback-target";
import { playMedia } from "../utils/media-navigation";

export function MediaActions({ detail }: { detail: Details }) {
  const { t } = useCatalogTranslation();
  const favorite = useSetFavorite();
  const target = playbackTarget(detail);
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-3">
        {target ? (
          <Button onPress={() => playMedia(target.kind, target.id, detail.id, detail.title)}>
            <Text>{t(target.resuming ? "resume" : "play")}</Text>
          </Button>
        ) : (
          <Text className="text-muted-foreground">{t("unavailable")}</Text>
        )}
        <Button
          variant="secondary"
          disabled={favorite.isPending}
          accessibilityState={{ selected: detail.favorite, disabled: favorite.isPending }}
          onPress={() => favorite.mutate({ mediaId: detail.id, favorite: !detail.favorite })}
        >
          <Text>{t(detail.favorite ? "removeFavorite" : "addFavorite")}</Text>
        </Button>
      </View>
      {favorite.isError ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {t("favoriteError")}
        </Text>
      ) : null}
    </View>
  );
}
