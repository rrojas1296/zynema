import { View } from "react-native";
import { SelectField } from "@/components/ui/select-field";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { useGenres } from "../hooks/use-genres";
import { useCatalogTranslation } from "../i18n";
import type { CatalogFilters as Filters } from "../types/catalog.types";

const sorts = ["recent", "rating", "title"] as const;
const currentYear = new Date().getFullYear();
const years = [
  ...Array.from({ length: currentYear - 1870 + 1 }, (_, index) => currentYear - index),
  ...Array.from({ length: 2200 - currentYear }, (_, index) => currentYear + index + 1),
].map((year) => ({ value: String(year), label: String(year) }));

export function CatalogFilters({
  value,
  onChange,
}: {
  value: Filters;
  onChange: (value: Filters) => void;
}) {
  const { t } = useCatalogTranslation();
  const genres = useGenres();
  const closeLabel = t("closePicker");
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-3">
        <SelectField
          className="min-w-[132px] flex-[1.15]"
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
          className="min-w-[112px] flex-1"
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
      <SelectField
        label={t("sort")}
        closeLabel={closeLabel}
        value={value.sort ?? "recent"}
        options={sorts.map((sort) => ({ value: sort, label: t(sort) }))}
        onChange={(sort) => onChange({ ...value, sort })}
      />
    </View>
  );
}
