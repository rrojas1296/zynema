import { useState } from "react";
import { View } from "react-native";
import { ArrowDownWideNarrow, CalendarDays, Shapes, SlidersHorizontal } from "lucide-react-native";
import { SelectField } from "@/components/ui/select-field";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { useGenres } from "../hooks/use-genres";
import { useCatalogTranslation } from "../i18n";
import type { CatalogFilters as Filters } from "../types/catalog.types";

const sorts = ["recent", "rating", "title"] as const;
const YEARS_BACK = 50;

export function CatalogFilters({
  value,
  onChange,
  onClear,
}: {
  value: Filters;
  onChange: (value: Filters) => void;
  onClear?: () => void;
}) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const genres = useGenres();
  const closeLabel = t("closePicker");
  const sort = value.sort ?? "recent";
  const [years] = useState(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: YEARS_BACK + 1 }, (_, index) => {
      const year = String(currentYear - index);
      return { value: year, label: year };
    });
  });
  return (
    <View className="gap-2">
      <View className="min-h-11 flex-row flex-wrap content-center items-center justify-between gap-x-2">
        <View className="flex-row items-center gap-2">
          <SlidersHorizontal size={16} color={colors.muted} aria-hidden />
          <Text accessibilityRole="header" className="text-base font-bold">
            {t("filters")}
          </Text>
        </View>
        {onClear ? (
          <Button variant="ghost" size="sm" onPress={onClear} className="px-2">
            <Text>{t("clearFilters")}</Text>
          </Button>
        ) : null}
      </View>
      <View className="flex-row flex-wrap items-stretch gap-2">
        <SelectField
          compact
          className="max-w-full"
          chip={{ icon: Shapes, active: Boolean(value.genre) }}
          label={t("genre")}
          closeLabel={closeLabel}
          value={value.genre ?? ""}
          options={[
            { value: "", label: t("allGenres") },
            ...(genres.data?.map(({ id, name }) => ({ value: id, label: name })) ?? []),
          ]}
          onChange={(genre) => onChange({ ...value, genre: genre || undefined })}
        />
        <SelectField
          compact
          className="max-w-full"
          chip={{ icon: CalendarDays, active: Boolean(value.year) }}
          label={t("year")}
          closeLabel={closeLabel}
          value={value.year?.toString() ?? ""}
          options={[{ value: "", label: t("anyYear") }, ...years]}
          onChange={(year) => onChange({ ...value, year: year ? Number(year) : undefined })}
        />
        <SelectField
          compact
          className="max-w-full"
          chip={{ icon: ArrowDownWideNarrow, active: sort !== "recent" }}
          label={t("sort")}
          closeLabel={closeLabel}
          value={sort}
          options={sorts.map((sort) => ({ value: sort, label: t(sort) }))}
          onChange={(sort) => onChange({ ...value, sort })}
        />
      </View>
      {genres.isError ? (
        <View className="flex-row items-center gap-2">
          <Text accessibilityRole="alert" className="flex-1 text-sm text-destructive">
            {t("genresError")}
          </Text>
          <Button variant="ghost" onPress={() => void genres.refetch()}>
            <Text>{t("retry")}</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
}
