import { useState } from "react";
import { View } from "react-native";
import { ScreenGradient } from "@/components/ui/gradient-surface";
import { useCatalog } from "../hooks/use-catalog";
import { useCatalogScope } from "../hooks/use-catalog-scope";
import { BrowseCatalogHeader } from "../components/browse-catalog-header";
import { CatalogGrid } from "../components/catalog-grid";
import type { CatalogFilters as Filters, MediaType } from "../types/catalog.types";

const defaultFilters: Filters = { sort: "recent" };

export function BrowseScreen({ type }: { type: MediaType }) {
  const scope = useCatalogScope();
  const [filters, setFilters] = useState(defaultFilters);
  const isFiltered = Boolean(filters.genre || filters.year || filters.sort !== "recent");
  const result = useCatalog({ ...filters, type });
  const items = [
    ...new Map(
      result.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]) ?? [],
    ).values(),
  ];
  return (
    <View className="flex-1 bg-background">
      <ScreenGradient />
      <CatalogGrid
        presentation="posters"
        edgeToEdgeHeader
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
          <BrowseCatalogHeader
            type={type}
            enabled={scope.enabled}
            filters={filters}
            filtered={isFiltered}
            onChange={setFilters}
            onClear={() => setFilters(defaultFilters)}
          />
        }
      />
    </View>
  );
}
