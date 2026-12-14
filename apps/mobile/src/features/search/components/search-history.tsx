import { View } from "react-native";
import { CatalogSectionHeading } from "@/features/catalog/components/catalog-heading";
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
  if (!items.length && !error) return null;
  return (
    <View className="gap-2">
      {items.length ? (
        <>
          <CatalogSectionHeading
            title={t("history")}
            action={
              <Button variant="ghost" size="sm" onPress={onClear} className="max-w-[50%] px-2">
                <Text className="shrink text-right text-sm">{t("clearHistory")}</Text>
              </Button>
            }
          />
          <View className="flex-row flex-wrap gap-2">
            {items.map((item) => (
              <Button
                key={item}
                variant="outline"
                size="sm"
                className="max-w-full"
                onPress={() => onSelect(item)}
              >
                <Text className="shrink text-sm" numberOfLines={2}>
                  {item}
                </Text>
              </Button>
            ))}
          </View>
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
