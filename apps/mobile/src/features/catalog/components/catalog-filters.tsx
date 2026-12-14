import { View } from "react-native";
import { SlidersHorizontal } from "lucide-react-native";
import { SelectField } from "@/components/ui/select-field";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { useGenres } from "../hooks/use-genres";
import { useCatalogTranslation } from "../i18n";
import type { CatalogFilters as Filters } from "../types/catalog.types";

const sorts = ["recent", "rating", "title"] as const;
const compactField = "min-w-0 shrink grow basis-[124px]";
const currentYear = new Date().getFullYear();
const years = [
  ...Array.from({ length: currentYear - 1870 + 1 }, (_, index) => currentYear - index),
  ...Array.from({ length: 2200 - currentYear }, (_, index) => currentYear + index + 1),
].map((year) => ({ value: String(year), label: String(year) }));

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
  return (
    <View className="gap-1">
      <View className="min-h-11 flex-row flex-wrap content-center items-center justify-between gap-x-2">
        <View className="flex-row items-center gap-2">
          <SlidersHorizontal size={16} color={colors.muted} aria-hidden />
          <Text className="text-sm font-semibold">{t("filters")}</Text>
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
          className={compactField}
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
          className={compactField}
          label={t("year")}
          closeLabel={closeLabel}
          value={value.year?.toString() ?? ""}
          options={[{ value: "", label: t("anyYear") }, ...years]}
          search={{
            label: t("findYear"),
            empty: t("noYears"),
            keyboardType: "number-pad",
            maxLength: 4,
          }}
          onChange={(year) => onChange({ ...value, year: year ? Number(year) : undefined })}
        />
        <SelectField
          compact
          className={compactField}
          label={t("sort")}
          closeLabel={closeLabel}
          value={value.sort ?? "recent"}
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
