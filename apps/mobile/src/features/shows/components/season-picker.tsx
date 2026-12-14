import { Platform, ScrollView } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { Season } from "@/features/catalog/types/catalog.types";

export function SeasonPicker({
  seasons,
  selected,
  onSelect,
  inPlayer = false,
}: {
  seasons: readonly Pick<Season, "id" | "number">[];
  selected?: string;
  onSelect: (id: string) => void;
  inPlayer?: boolean;
}) {
  const { t } = useCatalogTranslation();
  if (!seasons.length) return null;
  return (
    <ScrollView
      horizontal
      role="group"
      accessibilityLabel={t("seasons")}
      style={{ flexGrow: 0 }}
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-2 py-1"
    >
      {seasons.map((season) => {
        const active = season.id === selected;
        return (
          <Button
            key={season.id}
            {...(Platform.OS === "web"
              ? { "aria-pressed": active }
              : { accessibilityState: { selected: active } })}
            variant={active ? "default" : inPlayer ? "ghost" : "outline"}
            size="sm"
            className={inPlayer && !active ? "border border-[#38333d] bg-[#201d24]" : undefined}
            onPress={() => onSelect(season.id)}
          >
            <Text className={inPlayer ? "text-sm text-white" : "text-sm"}>
              {t("season", { number: season.number })}
            </Text>
          </Button>
        );
      })}
    </ScrollView>
  );
}
