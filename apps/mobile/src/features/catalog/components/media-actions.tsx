import type { ReactNode } from "react";
import { Platform, View } from "react-native";
import { Heart, Play } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import type { Details } from "../types/catalog.types";
import { useSetFavorite } from "../hooks/use-set-favorite";
import { useCatalogTranslation } from "../i18n";
import { playbackTarget } from "../utils/playback-target";
import { playMedia } from "../utils/media-navigation";

export function MediaActions({
  detail,
  compact = false,
  children,
}: {
  detail: Details;
  compact?: boolean;
  children?: ReactNode;
}) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const favorite = useSetFavorite(detail.type, detail.id);
  const target = playbackTarget(detail);
  const playbackLabel = target?.resuming ? t(compact ? "resumePlayback" : "resume") : t("play");
  const favoriteLabel = t(detail.favorite ? "removeFavorite" : "addFavorite");
  const unavailable = <Text className="text-muted-foreground">{t("unavailable")}</Text>;
  return (
    <View className="gap-3">
      {compact && !target ? unavailable : null}
      <View
        className={compact ? "flex-row flex-wrap items-center gap-2" : "flex-row flex-wrap gap-3"}
      >
        {target ? (
          <Button
            className={compact ? "grow basis-24 rounded-full px-2" : undefined}
            onPress={() => playMedia(target.kind, target.id, detail.id, detail.title)}
          >
            {compact ? <Play size={15} color="#fff" fill="#fff" aria-hidden /> : null}
            <Text className={compact ? "shrink text-center text-sm" : "text-center"}>
              {playbackLabel}
            </Text>
          </Button>
        ) : compact ? null : (
          unavailable
        )}
        {children}
        <Button
          variant={compact ? "outline" : "secondary"}
          size={compact ? "icon" : "default"}
          className={compact ? "rounded-full bg-transparent" : undefined}
          accessibilityLabel={favoriteLabel}
          {...(Platform.OS === "web"
            ? { "aria-pressed": detail.favorite, "aria-disabled": favorite.isSaving || undefined }
            : { accessibilityState: { selected: detail.favorite, disabled: favorite.isSaving } })}
          onPress={() => favorite.setFavorite(!detail.favorite)}
        >
          {compact ? (
            <Heart
              size={20}
              color={colors.foreground}
              fill={detail.favorite ? colors.foreground : "none"}
              aria-hidden
            />
          ) : (
            <Text>{favoriteLabel}</Text>
          )}
        </Button>
      </View>
      {favorite.error ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {t("favoriteError")}
        </Text>
      ) : null}
    </View>
  );
}
