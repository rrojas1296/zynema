import { useEffect, useState } from "react";
import { View } from "react-native";
import { ScreenGradient } from "@/components/ui/gradient-surface";
import { CatalogFilters } from "@/features/catalog/components/catalog-filters";
import { CatalogGrid } from "@/features/catalog/components/catalog-grid";
import { CatalogSectionHeading } from "@/features/catalog/components/catalog-heading";
import {
  CatalogHeaderContent,
  CatalogMasthead,
} from "@/features/catalog/components/catalog-page-header";
import { useCatalog } from "@/features/catalog/hooks/use-catalog";
import { useFavorites } from "@/features/catalog/hooks/use-favorites";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { useDebouncedSearch } from "../hooks/use-debounced-search";
import { useSearchHistory } from "../hooks/use-search-history";
import { SearchControls } from "./search-controls";
import { SearchHistory } from "./search-history";
import type { CatalogFilters as Filters } from "@/features/catalog/types/catalog.types";

const defaultFilters: Filters = { sort: "recent" };

export function SearchContent() {
  const { t } = useCatalogTranslation();
  const scope = useCatalogScope();
  const [text, setText] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filters, setFilters] = useState(defaultFilters);
  const query = text.trim();
  const filtered = Boolean(filters.genre || filters.year || filters.sort !== "recent");
  const catalogActive = Boolean(query || filtered);
  const debounced = useDebouncedSearch(text, `${scope.serverId}:${scope.profileId}`);
  const history = useSearchHistory(scope.enabled ? scope.serverId : "", scope.profileId);
  // Change the query key immediately when input changes, disabling it until the debounce settles.
  // This unsubscribes the old request and consumes its AbortSignal instead of showing stale hits.
  const catalog = useCatalog(
    { ...filters, q: query },
    !favoritesOnly && debounced.ready && catalogActive,
  );
  const favorites = useFavorites(query, favoritesOnly && debounced.ready);
  const result = favoritesOnly ? favorites : catalog;
  const showingResults = scope.enabled && (favoritesOnly || catalogActive);
  const visible = showingResults && debounced.ready;
  const items = visible
    ? [
        ...new Map(
          result.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]) ?? [],
        ).values(),
      ]
    : [];
  const remember = history.remember;
  useEffect(() => {
    if (visible && result.isSuccess && debounced.value) remember(debounced.value);
  }, [visible, result.isSuccess, debounced.value, remember]);
  return (
    <View className="flex-1 bg-background">
      <ScreenGradient />
      <CatalogGrid
        presentation="posters"
        edgeToEdgeHeader
        items={items}
        enabled={scope.enabled}
        empty={visible}
        loading={showingResults && (!debounced.ready || result.isPending)}
        error={visible ? result.error : null}
        refreshing={visible && result.isRefetching && !result.isFetchingNextPage}
        onRefresh={() => {
          if (visible) void result.refetch();
        }}
        retry={() => {
          if (visible) {
            if (result.isFetchNextPageError) void result.fetchNextPage();
            else void result.refetch();
          }
        }}
        fetchingNext={visible && result.isFetchingNextPage}
        onEndReached={() => {
          if (visible && result.hasNextPage && !result.isFetching && !result.isError)
            void result.fetchNextPage();
        }}
        header={
          <View>
            <CatalogMasthead
              title={t("search")}
              description={t("searchPrompt")}
              showSearch={false}
            />
            <CatalogHeaderContent>
              <SearchControls
                text={text}
                onChangeText={setText}
                favoritesOnly={favoritesOnly}
                onChangeScope={setFavoritesOnly}
              />
              {!favoritesOnly && scope.enabled ? (
                <CatalogFilters
                  value={filters}
                  onChange={setFilters}
                  onClear={filtered ? () => setFilters(defaultFilters) : undefined}
                />
              ) : null}
              {showingResults ? (
                <CatalogSectionHeading title={t(favoritesOnly ? "favorites" : "searchResults")} />
              ) : scope.enabled ? (
                <SearchHistory
                  items={history.items}
                  onSelect={setText}
                  onClear={history.clear}
                  error={history.error}
                />
              ) : null}
            </CatalogHeaderContent>
          </View>
        }
      />
    </View>
  );
}
