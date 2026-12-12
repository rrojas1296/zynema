import { useState } from "react";
import { View } from "react-native";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { useCatalog } from "../hooks/use-catalog";
import { useCatalogScope } from "../hooks/use-catalog-scope";
import { CatalogFilters } from "../components/catalog-filters";
import { CatalogGrid } from "../components/catalog-grid";
import type { CatalogFilters as Filters, MediaType } from "../types/catalog.types";
import { useCatalogTranslation } from "../i18n";

export function BrowseScreen({ type }: { type: MediaType }) {
  const { t } = useCatalogTranslation();
  const scope = useCatalogScope();
  const [filters, setFilters] = useState<Filters>({ sort: "recent" });
  const [year, setYear] = useState("");
  const result = useCatalog({ ...filters, type });
  const items = [
    ...new Map(
      result.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]) ?? [],
    ).values(),
  ];
  return (
    <Screen>
      <CatalogGrid
        items={scope.enabled ? items : []}
        enabled={scope.enabled}
        loading={result.isPending}
        error={result.error}
        refreshing={result.isRefetching && !result.isFetchingNextPage}
        onRefresh={() => {
          if (scope.enabled) void result.refetch();
        }}
        retry={() => {
          if (scope.enabled) {
            if (result.isFetchNextPageError) void result.fetchNextPage();
            else void result.refetch();
          }
        }}
        fetchingNext={result.isFetchingNextPage}
        onEndReached={() => {
          if (scope.enabled && result.hasNextPage && !result.isFetching && !result.isError)
            void result.fetchNextPage();
        }}
        header={
          <View className="gap-3 p-1">
            <Text accessibilityRole="header" className="text-3xl font-bold">
              {t(type === "MOVIE" ? "movies" : "shows")}
            </Text>
            {scope.enabled ? (
              <CatalogFilters
                value={filters}
                onChange={setFilters}
                year={year}
                onYearChange={(value) => {
                  setYear(value);
                  setFilters((previous) => ({
                    ...previous,
                    year:
                      /^\d{4}$/.test(value) && Number(value) >= 1870 && Number(value) <= 2200
                        ? Number(value)
                        : undefined,
                  }));
                }}
              />
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}
