import { useEffect, useState } from "react";
import { View } from "react-native";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CatalogGrid } from "@/features/catalog/components/catalog-grid";
import { useCatalog } from "@/features/catalog/hooks/use-catalog";
import { useFavorites } from "@/features/catalog/hooks/use-favorites";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { useDebouncedSearch } from "../hooks/use-debounced-search";
import { useSearchHistory } from "../hooks/use-search-history";
import { SearchHistory } from "../components/search-history";
import { CatalogFilters } from "@/features/catalog/components/catalog-filters";
import type { CatalogFilters as Filters } from "@/features/catalog/types/catalog.types";

export function SearchContent() {
  const { t } = useCatalogTranslation();
  const scope = useCatalogScope();
  const [text, setText] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filters, setFilters] = useState<Filters>({ sort: "recent" });
  const [year, setYear] = useState("");
  const debounced = useDebouncedSearch(text, `${scope.serverId}:${scope.profileId}`);
  const history = useSearchHistory(scope.enabled ? scope.serverId : "", scope.profileId);
  // Change the query key immediately when input changes, disabling it until the debounce settles.
  // This unsubscribes the old request and consumes its AbortSignal instead of showing stale hits.
  const catalog = useCatalog(
    { ...filters, q: text.trim() },
    !favoritesOnly && debounced.ready && Boolean(debounced.value),
  );
  const favorites = useFavorites(text.trim(), favoritesOnly && debounced.ready);
  const result = favoritesOnly ? favorites : catalog;
  const visible = scope.enabled && debounced.ready && (favoritesOnly || Boolean(debounced.value));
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
        items={items}
        enabled={scope.enabled}
        empty={visible}
        loading={
          scope.enabled &&
          ((!debounced.ready && Boolean(text.trim())) || (visible && result.isPending))
        }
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
          <View className="gap-3 p-1">
            <Text accessibilityRole="header" className="text-3xl font-bold">
              {t("search")}
            </Text>
            <Input
              accessibilityLabel={t("query")}
              placeholder={t("query")}
              value={text}
              maxLength={120}
              onChangeText={setText}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {text ? (
              <Button variant="ghost" onPress={() => setText("")}>
                <Text>{t("clearSearch")}</Text>
              </Button>
            ) : null}
            <View className="flex-row flex-wrap gap-2">
              <Button
                variant={!favoritesOnly ? "default" : "secondary"}
                accessibilityState={{ selected: !favoritesOnly }}
                onPress={() => setFavoritesOnly(false)}
              >
                <Text>{t("all")}</Text>
              </Button>
              <Button
                variant={favoritesOnly ? "default" : "secondary"}
                accessibilityState={{ selected: favoritesOnly }}
                onPress={() => setFavoritesOnly(true)}
              >
                <Text>{t("favoritesOnly")}</Text>
              </Button>
            </View>
            {!favoritesOnly && scope.enabled ? (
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
            {!text.trim() ? (
              <>
                <Text className="text-muted-foreground">{t("searchPrompt")}</Text>
                <SearchHistory
                  items={history.items}
                  onSelect={setText}
                  onClear={history.clear}
                  error={history.error}
                />
              </>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}
