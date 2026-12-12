import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { Season } from "@/features/catalog/types/catalog.types";

export function SeasonPicker({
  seasons,
  selected,
  onSelect,
}: {
  seasons: Season[];
  selected?: string;
  onSelect: (id: string) => void;
}) {
  const { t } = useCatalogTranslation();
  return (
    <View className="gap-3 py-4">
      <Text accessibilityRole="header" className="text-xl font-bold">
        {t("seasons")}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {seasons.map((season) => (
            <Button
              key={season.id}
              accessibilityState={{ selected: season.id === selected }}
              variant={season.id === selected ? "default" : "secondary"}
              onPress={() => onSelect(season.id)}
            >
              <Text>{t("season", { number: season.number })}</Text>
            </Button>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
