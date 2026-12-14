import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { Search, X } from "lucide-react-native";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CatalogFilters } from "@/features/catalog/components/catalog-filters";
import { CatalogGrid } from "@/features/catalog/components/catalog-grid";
import {
  CatalogHeading,
  CatalogSectionHeading,
} from "@/features/catalog/components/catalog-heading";
import { useCatalog } from "@/features/catalog/hooks/use-catalog";
import { useFavorites } from "@/features/catalog/hooks/use-favorites";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { useDebouncedSearch } from "../hooks/use-debounced-search";
import { useSearchHistory } from "../hooks/use-search-history";
import { SearchHistory } from "../components/search-history";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";
import type { CatalogFilters as Filters } from "@/features/catalog/types/catalog.types";

const defaultFilters: Filters = { sort: "recent" };

function scopeButtonState(selected: boolean) {
  // Keep browser-native buttons so the scope works with Enter and Space.
  return Platform.OS === "web"
    ? { "aria-pressed": selected }
    : { accessibilityState: { selected } };
}

export function SearchContent() {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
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
    <Screen>
      <CatalogGrid
        presentation="posters"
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
          <View className="gap-4 px-1.5 pb-3 pt-3">
            <CatalogHeading title={t("search")} description={t("searchPrompt")} />
            <View accessibilityRole="search" className="relative">
              <View pointerEvents="none" className="absolute inset-y-0 left-4 z-10 justify-center">
                <Search size={20} color={colors.muted} aria-hidden />
              </View>
              <Input
                accessibilityLabel={t("query")}
                placeholder={t("searchPlaceholder")}
                className={cn("pl-12", text && "pr-14")}
                value={text}
                maxLength={120}
                onChangeText={setText}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType="search"
              />
              {text ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute inset-y-0 right-0 h-auto"
                  accessibilityLabel={t("clearSearch")}
                  onPress={() => setText("")}
                >
                  <X size={20} color={colors.muted} aria-hidden />
                </Button>
              ) : null}
            </View>
            <View
              role="group"
              accessibilityLabel={t("searchScope")}
              className="flex-row items-stretch gap-1 rounded-2xl border border-border bg-secondary p-1"
            >
              <Button
                className="min-w-0 flex-1 px-2 py-2"
                size="sm"
                variant={!favoritesOnly ? "default" : "ghost"}
                {...scopeButtonState(!favoritesOnly)}
                onPress={() => setFavoritesOnly(false)}
              >
                <Text className="shrink text-center text-sm">{t("all")}</Text>
              </Button>
              <Button
                className="min-w-0 flex-1 px-2 py-2"
                size="sm"
                variant={favoritesOnly ? "default" : "ghost"}
                {...scopeButtonState(favoritesOnly)}
                onPress={() => setFavoritesOnly(true)}
              >
                <Text className="shrink text-center text-sm">{t("favoritesOnly")}</Text>
              </Button>
            </View>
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
          </View>
        }
      />
    </Screen>
  );
}
