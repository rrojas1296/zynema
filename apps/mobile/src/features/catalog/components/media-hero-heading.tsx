import { Star } from "lucide-react-native";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";
import { useCatalogTranslation } from "../i18n";
import type { Genre, MediaCard } from "../types/catalog.types";

export function MediaHeroHeading({
  media,
  label,
  genres,
}: {
  media: Pick<MediaCard, "title" | "type" | "year" | "rating">;
  label?: string;
  genres?: Genre[];
}) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  return (
    <View className="gap-1.5" pointerEvents="none">
      {label ? (
        <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </Text>
      ) : null}
      <Text
        accessibilityRole="header"
        className="text-[30px] font-extrabold leading-9 tracking-tight"
      >
        {media.title}
      </Text>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
      {genres?.length ? (
        <Text className="text-sm leading-5 text-muted-foreground">
          {genres.map(({ name }) => name).join(" · ")}
        </Text>
      ) : null}
    </View>
  );
}
