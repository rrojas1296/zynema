import { useState } from "react";
import { View } from "react-native";
import { Screen } from "@/components/shared/screen";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useCatalog } from "../hooks/use-catalog";
import { useCatalogScope } from "../hooks/use-catalog-scope";
import { CatalogFilters } from "../components/catalog-filters";
import { CatalogGrid } from "../components/catalog-grid";
import { CatalogHeading } from "../components/catalog-heading";
import type { CatalogFilters as Filters, MediaType } from "../types/catalog.types";
import { useCatalogTranslation } from "../i18n";

const defaultFilters: Filters = { sort: "recent" };

export function BrowseScreen({ type }: { type: MediaType }) {
  const { t } = useCatalogTranslation();
  const scope = useCatalogScope();
  const [filters, setFilters] = useState(defaultFilters);
  const isFiltered = Boolean(filters.genre || filters.year || filters.sort !== "recent");
  const isMovie = type === "MOVIE";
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
          <View className="gap-4 px-1.5 pb-4 pt-3">
            <CatalogHeading
              title={t(isMovie ? "movies" : "shows")}
              description={t(isMovie ? "moviesPrompt" : "showsPrompt")}
            />
            {scope.enabled ? (
              <>
                <CatalogFilters value={filters} onChange={setFilters} />
                <View className="min-h-11 flex-row flex-wrap items-center justify-between gap-x-2">
                  <Text accessibilityRole="header" className="text-xl font-bold">
                    {t(isFiltered ? "searchResults" : "all")}
                  </Text>
                  {isFiltered ? (
                    <Button variant="ghost" size="sm" onPress={() => setFilters(defaultFilters)}>
                      <Text>{t("clearFilters")}</Text>
                    </Button>
                  ) : null}
                </View>
              </>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}
