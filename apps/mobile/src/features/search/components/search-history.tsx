import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { useCatalogTranslation } from "@/features/catalog/i18n";

export function SearchHistory({
  items,
  onSelect,
  onClear,
  error,
}: {
  items: string[];
  onSelect: (value: string) => void;
  onClear: () => void;
  error: boolean;
}) {
  const { t } = useCatalogTranslation();
  return (
    <View className="gap-2 py-3">
      {items.length ? (
        <>
          <Text accessibilityRole="header" className="font-semibold">
            {t("history")}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {items.map((item) => (
              <Button key={item} variant="secondary" onPress={() => onSelect(item)}>
                <Text>{item}</Text>
              </Button>
            ))}
          </View>
          <Button variant="ghost" onPress={onClear}>
            <Text>{t("clearHistory")}</Text>
          </Button>
        </>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {t("historyError")}
        </Text>
      ) : null}
    </View>
  );
}
