import { ScrollView, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { useGenres } from "../hooks/use-genres";
import { useCatalogTranslation } from "../i18n";
import type { CatalogFilters } from "../types/catalog.types";
import { CatalogStatus } from "./catalog-status";

export function CatalogFilters({
  value,
  onChange,
  year,
  onYearChange,
}: {
  value: CatalogFilters;
  onChange: (value: CatalogFilters) => void;
  year: string;
  onYearChange: (value: string) => void;
}) {
  const { t } = useCatalogTranslation();
  const genres = useGenres();
  const invalidYear = Boolean(
    year && (!/^\d{4}$/.test(year) || Number(year) < 1870 || Number(year) > 2200),
  );
  return (
    <View className="gap-3 py-3">
      <Text accessibilityRole="header" className="font-semibold">
        {t("genre")}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row gap-2">
          <Button
            variant={!value.genre ? "default" : "secondary"}
            accessibilityState={{ selected: !value.genre }}
            onPress={() => onChange({ ...value, genre: undefined })}
          >
            <Text>{t("allGenres")}</Text>
          </Button>
          {genres.data?.map((genre) => (
            <Button
              key={genre.id}
              accessibilityState={{ selected: value.genre === genre.id }}
              variant={value.genre === genre.id ? "default" : "secondary"}
              onPress={() => onChange({ ...value, genre: genre.id })}
            >
              <Text>{genre.name}</Text>
            </Button>
          ))}
        </View>
      </ScrollView>
      {genres.isError ? (
        <CatalogStatus
          error={genres.error}
          retry={() => {
            void genres.refetch();
          }}
        />
      ) : null}
      <Input
        accessibilityLabel={t("year")}
        placeholder={t("year")}
        keyboardType="number-pad"
        maxLength={4}
        value={year}
        onChangeText={onYearChange}
      />
      {invalidYear ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {t("invalidYear")}
        </Text>
      ) : null}
      <Text className="font-semibold">{t("sort")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {(["recent", "rating", "title"] as const).map((sort) => (
            <Button
              key={sort}
              accessibilityState={{ selected: (value.sort ?? "recent") === sort }}
              variant={(value.sort ?? "recent") === sort ? "default" : "secondary"}
              onPress={() => onChange({ ...value, sort })}
            >
              <Text>{t(sort)}</Text>
            </Button>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
